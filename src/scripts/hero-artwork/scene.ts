import {
  AddEquation,
  BufferAttribute,
  BufferGeometry,
  CustomBlending,
  DoubleSide,
  Group,
  Mesh,
  NormalBlending,
  OneFactor,
  OrthographicCamera,
  PlaneGeometry,
  Points,
  Scene,
  ShaderMaterial,
  Texture,
  Vector3,
  Vector4,
  WebGLRenderer,
  ZeroFactor,
} from "three";
import { IMAGE_SIZE, RINGS, TWINKLE_POINTS, type RingSpec } from "./data";
import { MAX_PULSES, TRAIL_LENGTH, type MotionFrame } from "./motion";
import type { QualityTier } from "./quality";

export { Motion } from "./motion";

export interface HeroSceneElements {
  canvas: HTMLCanvasElement;
  panel: HTMLElement;
  artBox: HTMLElement;
  poster: HTMLImageElement;
}

export interface HeroScene {
  render(frame: MotionFrame, time: number): void;
  resize(): void;
  setTier(tier: QualityTier): void;
  dispose(): void;
}

const BRAND = new Vector3(0.886, 0.91, 0);
// CSS pixels the artwork wanders during the camera drift.
const DRIFT_DISTANCE = 6;

const TIERS = {
  high: { pixelRatio: 1.5, dust: 140, trail: TRAIL_LENGTH, twinkles: 70 },
  low: { pixelRatio: 1, dust: 50, trail: 5, twinkles: 35 },
} as const;

const imageVertex = /* glsl */ `
  varying vec2 vImg;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vImg = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

// The baked render already contains the glow. Yellow pixels are dimmed to a
// resting level and re-lit by the rings and pulses, so the baked light and
// its reflections breathe along with the live layers.
const backgroundFragment = /* glsl */ `
  uniform sampler2D uMap;
  uniform vec4 uVisible;
  uniform float uFeather;
  uniform vec4 uRings[2];
  uniform float uNetwork;
  uniform vec4 uPulses[${MAX_PULSES}];
  uniform vec3 uBrand;
  varying vec2 vImg;
  varying vec2 vUv;

  void main() {
    vec3 color = texture2D(uMap, vUv).rgb;
    float chroma = min(color.r, color.g) - color.b;
    float yellow = smoothstep(0.04, 0.3, chroma)
      * (1.0 - smoothstep(0.1, 0.3, abs(color.r - color.g)));

    float level = uNetwork;
    float weight = 1.0;
    for (int i = 0; i < 2; i++) {
      float d = distance(vImg, uRings[i].xy) / uRings[i].z;
      float w = 3.0 * exp(-d * d);
      level += uRings[i].w * w;
      weight += w;
    }
    level /= weight;

    float pulse = 0.0;
    for (int i = 0; i < ${MAX_PULSES}; i++) {
      vec2 d = (vImg - uPulses[i].xy) / uPulses[i].w;
      pulse += uPulses[i].z * exp(-dot(d, d));
    }

    float luma = dot(color, vec3(0.299, 0.587, 0.114));
    vec3 branded = mix(color, uBrand * luma * 1.35, 0.35);
    float gain = 0.45 + 0.8 * level + 1.1 * pulse;
    color = mix(color, branded * gain, yellow);

    float alpha = smoothstep(uVisible.x, uVisible.x + uFeather, vImg.x)
      * smoothstep(uVisible.z, uVisible.z - uFeather, vImg.x)
      * smoothstep(uVisible.y, uVisible.y + uFeather, vImg.y)
      * smoothstep(uVisible.w, uVisible.w - uFeather, vImg.y);
    gl_FragColor = vec4(color, alpha);
  }
`;

const ringFragment = /* glsl */ `
  uniform vec2 uCenter;
  uniform vec2 uAxes;
  uniform float uRotation;
  uniform float uBand;
  uniform float uHalo;
  uniform float uIntensity;
  uniform float uTime;
  uniform vec3 uBrand;
  varying vec2 vImg;

  void main() {
    vec2 d = vImg - uCenter;
    float c = cos(uRotation);
    float s = sin(uRotation);
    vec2 q = vec2(c * d.x + s * d.y, -s * d.x + c * d.y);
    vec2 n = q / uAxes;
    float len = max(length(n), 1e-4);
    // First-order distance to the ellipse, in image pixels.
    float dist = (len - 1.0) / max(length(q / (uAxes * uAxes)) / len, 1e-4);

    float core = exp(-pow(dist / uBand, 2.0));
    float halo = uHalo * uHalo / (uHalo * uHalo + dist * dist);
    halo *= 1.0 - smoothstep(uHalo * 2.5, uHalo * 4.0, abs(dist));
    float sweep = pow(0.5 + 0.5 * cos(atan(n.y, n.x) - uTime * 0.5), 14.0);

    vec3 color = uBrand * (halo * 0.32 + core * 0.45 + core * sweep * 0.5)
      + vec3(1.0, 1.0, 0.82) * core * core * 0.35;
    gl_FragColor = vec4(color * uIntensity, 1.0);
  }
`;

const glowPointVertex = /* glsl */ `
  attribute float aSize;
  attribute float aAlpha;
  uniform float uScale;
  varying float vAlpha;
  void main() {
    vAlpha = aAlpha;
    gl_PointSize = aSize * uScale;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const glowPointFragment = /* glsl */ `
  uniform vec3 uBrand;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    float core = exp(-d * d * 18.0);
    float halo = exp(-d * d * 3.5) * (1.0 - d);
    vec3 color = uBrand * halo * 0.7 + vec3(1.0, 1.0, 0.85) * core;
    gl_FragColor = vec4(color * vAlpha, 1.0);
  }
`;

const twinkleVertex = /* glsl */ `
  attribute vec2 aTwinkle;
  uniform float uTime;
  uniform float uScale;
  varying float vAlpha;
  void main() {
    float flash = pow(max(0.0, sin(uTime * aTwinkle.y + aTwinkle.x)), 40.0);
    vAlpha = flash * 0.9;
    gl_PointSize = 22.0 * uScale * (0.5 + 0.5 * flash);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const dustVertex = /* glsl */ `
  attribute vec3 aSeed;
  attribute vec2 aVelocity;
  attribute vec3 aColor;
  uniform float uTime;
  uniform vec2 uSize;
  uniform vec2 uDrift;
  uniform float uPixelRatio;
  varying float vAlpha;
  varying vec3 vColor;
  void main() {
    float depth = aSeed.z;
    vec2 travel = aVelocity * uTime + uDrift * mix(0.4, 1.8, depth);
    vec2 p = mod(position.xy + travel, uSize + 40.0) - 20.0;
    vAlpha = mix(0.12, 0.5, depth) * (0.65 + 0.35 * sin(uTime * 0.6 + aSeed.x * 6.283));
    vColor = aColor;
    gl_PointSize = mix(1.4, 3.8, depth) * uPixelRatio;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 0.0, 1.0);
  }
`;

const dustFragment = /* glsl */ `
  varying float vAlpha;
  varying vec3 vColor;
  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    gl_FragColor = vec4(vColor, vAlpha * (1.0 - smoothstep(0.2, 1.0, d)));
  }
`;

function additive(
  uniforms: ShaderMaterial["uniforms"],
  vertexShader: string,
  fragmentShader: string,
) {
  // Adds light without touching alpha, so glows never darken transparent areas.
  return new ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    blending: CustomBlending,
    blendEquation: AddEquation,
    blendSrc: OneFactor,
    blendDst: OneFactor,
    blendSrcAlpha: ZeroFactor,
    blendDstAlpha: OneFactor,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    side: DoubleSide,
  });
}

function createRing(spec: RingSpec) {
  const size = 2 * (spec.rx + spec.haloWidth * 4);
  const geometry = new PlaneGeometry(size, size).translate(spec.cx, spec.cy, 0);
  const material = additive(
    {
      uCenter: { value: [spec.cx, spec.cy] },
      uAxes: { value: [spec.rx, spec.ry] },
      uRotation: { value: spec.rotation },
      uBand: { value: spec.bandWidth },
      uHalo: { value: spec.haloWidth },
      uIntensity: { value: 0 },
      uTime: { value: 0 },
      uBrand: { value: BRAND },
    },
    imageVertex,
    ringFragment,
  );
  return new Mesh(geometry, material);
}

function createPulsePoints() {
  const count = MAX_PULSES * (TRAIL_LENGTH + 1);
  const geometry = new BufferGeometry();
  geometry.setAttribute(
    "position",
    new BufferAttribute(new Float32Array(count * 3), 3),
  );
  geometry.setAttribute(
    "aSize",
    new BufferAttribute(new Float32Array(count), 1),
  );
  geometry.setAttribute(
    "aAlpha",
    new BufferAttribute(new Float32Array(count), 1),
  );
  const material = additive(
    { uScale: { value: 1 }, uBrand: { value: BRAND } },
    glowPointVertex,
    glowPointFragment,
  );
  const points = new Points(geometry, material);
  points.frustumCulled = false;
  return points;
}

function createTwinkles() {
  const geometry = new BufferGeometry();
  geometry.setAttribute(
    "position",
    new BufferAttribute(
      new Float32Array(TWINKLE_POINTS.flatMap(([x, y]) => [x, y, 0])),
      3,
    ),
  );
  geometry.setAttribute(
    "aTwinkle",
    new BufferAttribute(
      new Float32Array(
        TWINKLE_POINTS.flatMap(() => [
          Math.random() * Math.PI * 2,
          0.25 + Math.random() * 0.45,
        ]),
      ),
      2,
    ),
  );
  const material = additive(
    { uTime: { value: 0 }, uScale: { value: 1 }, uBrand: { value: BRAND } },
    twinkleVertex,
    glowPointFragment,
  );
  const points = new Points(geometry, material);
  points.frustumCulled = false;
  return points;
}

function createDust(count: number) {
  const positions = new Float32Array(count * 3);
  const seeds = new Float32Array(count * 3);
  const velocities = new Float32Array(count * 2);
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    positions.set([Math.random() * 4000, Math.random() * 4000, 0], i * 3);
    const depth = Math.random() ** 1.6;
    seeds.set([Math.random(), Math.random(), depth], i * 3);
    velocities.set(
      [(Math.random() - 0.3) * 6 * (0.4 + depth), -(2 + Math.random() * 5)],
      i * 2,
    );
    colors.set(
      Math.random() < 0.15 ? [0.89, 0.91, 0.3] : [0.78, 0.88, 0.86],
      i * 3,
    );
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(positions, 3));
  geometry.setAttribute("aSeed", new BufferAttribute(seeds, 3));
  geometry.setAttribute("aVelocity", new BufferAttribute(velocities, 2));
  geometry.setAttribute("aColor", new BufferAttribute(colors, 3));
  const material = new ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSize: { value: [1, 1] },
      uDrift: { value: [0, 0] },
      uPixelRatio: { value: 1 },
    },
    vertexShader: dustVertex,
    fragmentShader: dustFragment,
    blending: NormalBlending,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  const points = new Points(geometry, material);
  points.frustumCulled = false;
  return points;
}

export async function createHeroScene(
  { canvas, panel, artBox, poster }: HeroSceneElements,
  initialTier: QualityTier,
): Promise<HeroScene> {
  await poster.decode();
  const bitmap = await createImageBitmap(poster);

  const renderer = new WebGLRenderer({
    canvas,
    alpha: true,
    antialias: false,
    powerPreference: "low-power",
  });
  renderer.setClearColor(0x000000, 0);

  const scene = new Scene();
  const camera = new OrthographicCamera(0, 1, 0, -1, -10, 10);

  // Children of `art` are positioned in image pixels with y pointing down.
  const art = new Group();
  scene.add(art);

  // ImageBitmaps upload with the first row at v = 0, i.e. image y = 0.
  const texture = new Texture(bitmap);
  texture.flipY = false;
  texture.needsUpdate = true;
  const backgroundMaterial = new ShaderMaterial({
    uniforms: {
      uMap: { value: texture },
      uVisible: {
        value: new Vector4(0, 0, IMAGE_SIZE.width, IMAGE_SIZE.height),
      },
      uFeather: { value: 40 },
      uRings: {
        value: RINGS.map(
          (ring) => new Vector4(ring.cx, ring.cy, ring.rx * 1.6, 0),
        ),
      },
      uNetwork: { value: 0.6 },
      uPulses: {
        value: Array.from(
          { length: MAX_PULSES },
          () => new Vector4(0, 0, 0, 1),
        ),
      },
      uBrand: { value: BRAND },
    },
    vertexShader: imageVertex,
    fragmentShader: backgroundFragment,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    side: DoubleSide,
  });
  const background = new Mesh(
    new PlaneGeometry(IMAGE_SIZE.width, IMAGE_SIZE.height).translate(
      IMAGE_SIZE.width / 2,
      IMAGE_SIZE.height / 2,
      0,
    ),
    backgroundMaterial,
  );
  art.add(background);

  const rings = RINGS.map(createRing);
  const twinkles = createTwinkles();
  const pulses = createPulsePoints();
  art.add(...rings, twinkles, pulses);

  let dust = createDust(TIERS[initialTier].dust);
  dust.scale.set(1, -1, 1);
  scene.add(dust);

  let tier = initialTier;
  const layout = {
    width: 1,
    height: 1,
    scale: 1,
    originX: 0,
    originY: 0,
    centerX: 0,
    centerY: 0,
  };

  function resize() {
    const width = Math.max(1, panel.clientWidth);
    const height = Math.max(1, panel.clientHeight);
    const pixelRatio = Math.min(
      window.devicePixelRatio || 1,
      TIERS[tier].pixelRatio,
    );
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(width, height, false);
    camera.right = width;
    camera.bottom = -height;
    camera.updateProjectionMatrix();

    const boxX = artBox.offsetLeft;
    const boxY = artBox.offsetTop;
    const boxWidth = artBox.offsetWidth;
    const boxHeight = artBox.offsetHeight;
    const scale = Math.max(
      boxWidth / IMAGE_SIZE.width,
      boxHeight / IMAGE_SIZE.height,
    );
    Object.assign(layout, {
      width,
      height,
      scale,
      centerX: boxX + boxWidth / 2,
      centerY: boxY + boxHeight / 2,
      originX: boxX + boxWidth / 2 - (scale * IMAGE_SIZE.width) / 2,
      originY: boxY + boxHeight / 2 - (scale * IMAGE_SIZE.height) / 2,
    });

    // Match the poster's object-fit: cover crop, feathered at the edges.
    const visible = backgroundMaterial.uniforms.uVisible.value as Vector4;
    visible.set(
      (boxX - layout.originX) / scale,
      (boxY - layout.originY) / scale,
      (boxX + boxWidth - layout.originX) / scale,
      (boxY + boxHeight - layout.originY) / scale,
    );
    backgroundMaterial.uniforms.uFeather.value = (visible.z - visible.x) * 0.06;

    const pointScale = scale * pixelRatio;
    pulses.material.uniforms.uScale.value = pointScale;
    twinkles.material.uniforms.uScale.value = pointScale;
    dust.material.uniforms.uSize.value = [width, height];
    dust.material.uniforms.uPixelRatio.value = pixelRatio;
  }

  function writePulses(frame: MotionFrame) {
    const position = pulses.geometry.getAttribute(
      "position",
    ) as BufferAttribute;
    const size = pulses.geometry.getAttribute("aSize") as BufferAttribute;
    const alpha = pulses.geometry.getAttribute("aAlpha") as BufferAttribute;
    const uniformPulses = backgroundMaterial.uniforms.uPulses
      .value as Vector4[];
    const trailLength = TIERS[tier].trail;
    let index = 0;

    for (let p = 0; p < MAX_PULSES; p += 1) {
      const pulse = frame.pulses[p];
      uniformPulses[p].set(
        pulse?.x ?? 0,
        pulse?.y ?? 0,
        pulse?.strength ?? 0,
        26,
      );
      if (!pulse) {
        continue;
      }
      position.setXYZ(index, pulse.x, pulse.y, 0);
      size.setX(index, 30);
      alpha.setX(index, pulse.strength);
      index += 1;
      for (let t = 0; t < trailLength; t += 1) {
        const falloff = 1 - (t + 1) / (trailLength + 1);
        position.setXYZ(index, pulse.trail[t].x, pulse.trail[t].y, 0);
        size.setX(index, 10 + 14 * falloff);
        alpha.setX(index, pulse.strength * falloff * 0.6);
        index += 1;
      }
    }

    pulses.geometry.setDrawRange(0, index);
    position.needsUpdate = true;
    size.needsUpdate = true;
    alpha.needsUpdate = true;
  }

  function render(frame: MotionFrame, time: number) {
    const { drift } = frame;
    const zoom = drift.scale;
    art.position.set(
      layout.centerX +
        (layout.originX - layout.centerX) * zoom +
        drift.x * DRIFT_DISTANCE,
      -(
        layout.centerY +
        (layout.originY - layout.centerY) * zoom +
        drift.y * DRIFT_DISTANCE
      ),
      0,
    );
    art.scale.set(layout.scale * zoom, -layout.scale * zoom, 1);

    const uniformRings = backgroundMaterial.uniforms.uRings.value as Vector4[];
    rings.forEach((ring, index) => {
      ring.material.uniforms.uIntensity.value = frame.rings[index];
      ring.material.uniforms.uTime.value = time + index * 2.4;
      uniformRings[index].w = frame.rings[index];
    });
    backgroundMaterial.uniforms.uNetwork.value = frame.network;
    twinkles.material.uniforms.uTime.value = time;
    dust.material.uniforms.uTime.value = time;
    dust.material.uniforms.uDrift.value = [
      drift.x * DRIFT_DISTANCE,
      drift.y * DRIFT_DISTANCE,
    ];
    writePulses(frame);

    renderer.render(scene, camera);
  }

  function setTier(next: QualityTier) {
    tier = next;
    scene.remove(dust);
    dust.geometry.dispose();
    dust.material.dispose();
    dust = createDust(TIERS[tier].dust);
    dust.scale.set(1, -1, 1);
    scene.add(dust);
    twinkles.geometry.setDrawRange(0, TIERS[tier].twinkles);
    resize();
  }

  function dispose() {
    scene.traverse((object) => {
      if (object instanceof Mesh || object instanceof Points) {
        object.geometry.dispose();
        object.material.dispose();
      }
    });
    texture.dispose();
    bitmap.close();
    renderer.dispose();
  }

  twinkles.geometry.setDrawRange(0, TIERS[tier].twinkles);
  resize();

  return { render, resize, setTier, dispose };
}

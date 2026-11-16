import { FILAMENTS, type FilamentSpec } from "./data";

export const MAX_PULSES = 6;
export const TRAIL_LENGTH = 10;

// Image pixels per second.
const PULSE_SPEED = 150;
const TRAIL_SPACING = 7;
const SPAWN_INTERVAL: readonly [number, number] = [1.5, 3];
const RING_FLARE_DECAY = 1.4;

export interface Pulse {
  x: number;
  y: number;
  /** 0..1 envelope so pulses fade in and out instead of popping. */
  strength: number;
  /** Points behind the head, nearest first. */
  trail: readonly { x: number; y: number }[];
}

export interface MotionFrame {
  rings: [number, number];
  network: number;
  pulses: readonly Pulse[];
  drift: { x: number; y: number; scale: number };
}

interface ActivePulse {
  filament: number;
  elapsed: number;
  duration: number;
}

interface PreparedFilament {
  spec: FilamentSpec;
  cumulative: number[];
  length: number;
}

function prepare(spec: FilamentSpec): PreparedFilament {
  const cumulative = [0];
  for (let index = 1; index < spec.points.length; index += 1) {
    const [x0, y0] = spec.points[index - 1];
    const [x1, y1] = spec.points[index];
    cumulative.push(cumulative[index - 1] + Math.hypot(x1 - x0, y1 - y0));
  }
  return { spec, cumulative, length: cumulative[cumulative.length - 1] };
}

function pointAt(filament: PreparedFilament, progress: number) {
  const distance = progress * filament.length;
  const { cumulative, spec } = filament;
  let index = 1;
  while (index < cumulative.length - 1 && cumulative[index] < distance) {
    index += 1;
  }
  const segment = cumulative[index] - cumulative[index - 1] || 1;
  const t = (distance - cumulative[index - 1]) / segment;
  const [x0, y0] = spec.points[index - 1];
  const [x1, y1] = spec.points[index];
  return { x: x0 + (x1 - x0) * t, y: y0 + (y1 - y0) * t };
}

const easeInOut = (t: number) => t * t * (3 - 2 * t);

/**
 * Time-driven state for the calm idle animation: breathing rings, light
 * pulses travelling along filaments (flaring a ring on arrival) and a slow
 * camera drift.
 */
export class Motion {
  #filaments = FILAMENTS.map(prepare);
  #random: () => number;
  #time = 0;
  #nextSpawn: number;
  #active: ActivePulse[] = [];
  #flares: [number, number] = [0, 0];

  constructor(random: () => number = Math.random) {
    this.#random = random;
    this.#nextSpawn = 0.6;
  }

  advance(deltaSeconds: number): MotionFrame {
    this.#time += deltaSeconds;
    const decay = Math.exp(-deltaSeconds * RING_FLARE_DECAY);
    this.#flares = [this.#flares[0] * decay, this.#flares[1] * decay];

    for (const pulse of this.#active) {
      pulse.elapsed += deltaSeconds;
    }
    const finished = this.#active.filter((p) => p.elapsed >= p.duration);
    this.#active = this.#active.filter((p) => p.elapsed < p.duration);
    for (const pulse of finished) {
      const { target, next } = this.#filaments[pulse.filament].spec;
      if (target !== null) {
        this.#flares[target] = Math.min(1, this.#flares[target] + 0.55);
      }
      if (next !== null) {
        this.#spawn(next);
      }
    }

    if (this.#time >= this.#nextSpawn) {
      this.#spawn(Math.floor(this.#random() * this.#filaments.length));
      const [min, max] = SPAWN_INTERVAL;
      this.#nextSpawn = this.#time + min + this.#random() * (max - min);
    }

    return this.#frame();
  }

  /** A composed frame for reduced motion: both rings lit, two pulses mid-flight. */
  still(): MotionFrame {
    this.#time = 4.2;
    this.#flares = [0.25, 0.4];
    this.#active = [0, 2].map((filament, index) => {
      const duration = this.#filaments[filament].length / PULSE_SPEED;
      return { filament, duration, elapsed: duration * (0.45 + index * 0.1) };
    });
    return this.#frame();
  }

  #spawn(filament: number) {
    if (this.#active.length >= MAX_PULSES) {
      return;
    }
    this.#active.push({
      filament,
      elapsed: 0,
      duration: this.#filaments[filament].length / PULSE_SPEED,
    });
  }

  #frame(): MotionFrame {
    const t = this.#time;
    const breathe = (period: number, phase: number) =>
      0.5 + 0.5 * Math.sin((t / period) * Math.PI * 2 + phase);

    const pulses = this.#active.map((pulse) => {
      const filament = this.#filaments[pulse.filament];
      const linear = Math.min(1, pulse.elapsed / pulse.duration);
      const progress = easeInOut(linear);
      const strength = Math.min(1, linear * 6, (1 - linear) * 6 + 0.35);
      const trail = Array.from({ length: TRAIL_LENGTH }, (_, index) =>
        pointAt(
          filament,
          Math.max(
            0,
            progress - ((index + 1) * TRAIL_SPACING) / filament.length,
          ),
        ),
      );
      return { ...pointAt(filament, progress), strength, trail };
    });

    return {
      rings: [
        Math.min(1.4, 0.45 + 0.35 * breathe(6.2, 0) + this.#flares[0]),
        Math.min(1.4, 0.45 + 0.35 * breathe(5.3, 2.1) + this.#flares[1]),
      ],
      network: 0.55 + 0.15 * breathe(7.7, 1),
      pulses,
      drift: {
        x: Math.sin(t * 0.11) * 0.6 + Math.sin(t * 0.047 + 1.3) * 0.4,
        y: Math.sin(t * 0.083 + 0.7) * 0.7 + Math.sin(t * 0.031) * 0.3,
        scale: 1 + 0.006 * (0.5 + 0.5 * Math.sin(t * 0.09)),
      },
    };
  }
}

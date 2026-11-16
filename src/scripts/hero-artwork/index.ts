import { PlaybackController } from "./playback";
import { QualityMonitor, type QualityTier } from "./quality";

type ArtworkState = "poster" | "loading" | "ready" | "fallback";

function whenIdle(callback: () => void) {
  if ("requestIdleCallback" in window) {
    window.requestIdleCallback(callback, { timeout: 2000 });
  } else {
    setTimeout(callback, 200);
  }
}

function initialTier(): QualityTier {
  return window.matchMedia("(pointer: coarse), (width < 48rem)").matches
    ? "low"
    : "high";
}

function mount(root: HTMLElement) {
  const canvas = root.querySelector<HTMLCanvasElement>("[data-hero-canvas]");
  const artBox = root.querySelector<HTMLElement>("[data-hero-art]");
  const poster = root.querySelector<HTMLImageElement>("[data-hero-art] img");
  const toggle = root.querySelector<HTMLButtonElement>("[data-hero-toggle]");
  if (!canvas || !artBox || !poster || !toggle) {
    return;
  }

  const setState = (state: ArtworkState) => {
    root.dataset.state = state;
  };

  if (!("WebGL2RenderingContext" in window)) {
    setState("fallback");
    return;
  }

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const playback = new PlaybackController({
    reducedMotion: reducedMotion.matches,
  });
  let started = false;

  const start = async () => {
    setState("loading");
    const cleanups: (() => void)[] = [() => observer.disconnect()];
    let animationFrame = 0;

    try {
      const { createHeroScene, Motion } = await import("./scene");
      const monitor = new QualityMonitor({ initialTier: initialTier() });
      const scene = await createHeroScene(
        { canvas, panel: root, artBox, poster },
        monitor.tier,
      );
      const motion = new Motion();
      let lastFrame = playback.snapshot.paused
        ? motion.still()
        : motion.advance(0);
      let time = 0;
      let previous = 0;

      const fail = () => {
        cancelAnimationFrame(animationFrame);
        cleanups.forEach((cleanup) => cleanup());
        scene.dispose();
        toggle.hidden = true;
        setState("fallback");
      };

      const tick = (now: number) => {
        const delta = previous ? now - previous : 1000 / 60;
        previous = now;
        const verdict = monitor.addFrame(delta);
        if (verdict === "fallback") {
          fail();
          return;
        }
        if (verdict === "downgrade") {
          scene.setTier(monitor.tier);
        }
        const seconds = Math.min(delta, 100) / 1000;
        time += seconds;
        lastFrame = motion.advance(seconds);
        scene.render(lastFrame, time);
        animationFrame = requestAnimationFrame(tick);
      };

      const sync = () => {
        const { paused, running } = playback.snapshot;
        toggle.setAttribute("aria-pressed", String(paused));
        if (running && !animationFrame) {
          previous = 0;
          monitor.reset();
          animationFrame = requestAnimationFrame(tick);
        } else if (!running && animationFrame) {
          cancelAnimationFrame(animationFrame);
          animationFrame = 0;
        }
      };

      const resizeObserver = new ResizeObserver(() => {
        scene.resize();
        if (!animationFrame) {
          scene.render(lastFrame, time);
        }
      });
      resizeObserver.observe(root);

      const onVisibility = () => playback.setPageVisible(!document.hidden);
      const onReducedMotion = (event: MediaQueryListEvent) =>
        playback.setReducedMotion(event.matches);
      const onToggle = () => playback.toggle();
      const onContextLost = (event: Event) => {
        event.preventDefault();
        fail();
      };

      document.addEventListener("visibilitychange", onVisibility);
      reducedMotion.addEventListener("change", onReducedMotion);
      toggle.addEventListener("click", onToggle);
      canvas.addEventListener("webglcontextlost", onContextLost);
      const unsubscribe = playback.onChange(sync);
      cleanups.push(
        () => resizeObserver.disconnect(),
        () => document.removeEventListener("visibilitychange", onVisibility),
        () => reducedMotion.removeEventListener("change", onReducedMotion),
        () => toggle.removeEventListener("click", onToggle),
        () => canvas.removeEventListener("webglcontextlost", onContextLost),
        unsubscribe,
      );

      scene.render(lastFrame, time);
      setState("ready");
      toggle.hidden = false;
      sync();
    } catch (error) {
      cancelAnimationFrame(animationFrame);
      cleanups.forEach((cleanup) => cleanup());
      toggle.hidden = true;
      setState("fallback");
      console.warn("Hero artwork fell back to the static image.", error);
    }
  };

  const observer = new IntersectionObserver(
    ([entry]) => {
      playback.setInView(entry.isIntersecting);
      if (entry.isIntersecting && !started) {
        started = true;
        whenIdle(() => void start());
      }
    },
    { rootMargin: "200px 0px" },
  );
  observer.observe(root);
}

export function initHeroArtwork() {
  document
    .querySelectorAll<HTMLElement>("[data-hero-artwork]")
    .forEach((root) => mount(root));
}

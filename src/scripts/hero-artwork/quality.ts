export type QualityTier = "high" | "low";
export type QualityVerdict = "measuring" | "stable" | "downgrade" | "fallback";

interface QualityMonitorOptions {
  initialTier: QualityTier;
  warmupFrames?: number;
  sampleFrames?: number;
  minFps?: number;
}

// Gaps longer than this come from tab switches or pauses, not slow rendering.
const MAX_FRAME_GAP_MS = 250;

/**
 * Samples frame times once per tier and decides whether to keep the tier,
 * drop to a cheaper one, or give up on live rendering.
 */
export class QualityMonitor {
  #tier: QualityTier;
  #warmupFrames: number;
  #sampleFrames: number;
  #minFps: number;
  #seen = 0;
  #samples: number[] = [];
  #settled = false;

  constructor({
    initialTier,
    warmupFrames = 10,
    sampleFrames = 60,
    minFps = 45,
  }: QualityMonitorOptions) {
    this.#tier = initialTier;
    this.#warmupFrames = warmupFrames;
    this.#sampleFrames = sampleFrames;
    this.#minFps = minFps;
  }

  get tier(): QualityTier {
    return this.#tier;
  }

  /** Discards a partial sample, e.g. after the animation was paused. */
  reset(): void {
    this.#seen = 0;
    this.#samples = [];
  }

  addFrame(deltaMs: number): QualityVerdict {
    if (this.#settled) {
      return "stable";
    }
    if (deltaMs > MAX_FRAME_GAP_MS) {
      this.reset();
      return "measuring";
    }

    this.#seen += 1;
    if (this.#seen <= this.#warmupFrames) {
      return "measuring";
    }

    this.#samples.push(deltaMs);
    if (this.#samples.length < this.#sampleFrames) {
      return "measuring";
    }

    const averageMs =
      this.#samples.reduce((sum, value) => sum + value, 0) /
      this.#samples.length;
    this.reset();

    if (1000 / averageMs >= this.#minFps) {
      this.#settled = true;
      return "stable";
    }
    if (this.#tier === "high") {
      this.#tier = "low";
      return "downgrade";
    }
    this.#settled = true;
    return "fallback";
  }
}

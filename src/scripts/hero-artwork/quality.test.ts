import { describe, expect, it } from "vitest";
import { QualityMonitor, type QualityVerdict } from "./quality";

function feed(monitor: QualityMonitor, frames: number, deltaMs: number) {
  let verdict: QualityVerdict = "measuring";
  for (let frame = 0; frame < frames; frame += 1) {
    verdict = monitor.addFrame(deltaMs);
  }
  return verdict;
}

const options = { warmupFrames: 2, sampleFrames: 5, minFps: 45 };
const fast = 1000 / 60;
const slow = 1000 / 30;

describe("QualityMonitor", () => {
  it("settles on the current tier when the frame rate is healthy", () => {
    const monitor = new QualityMonitor({ initialTier: "high", ...options });

    expect(feed(monitor, 6, fast)).toBe("measuring");
    expect(monitor.addFrame(fast)).toBe("stable");
    expect(feed(monitor, 20, slow)).toBe("stable");
    expect(monitor.tier).toBe("high");
  });

  it("ignores slow warmup frames such as shader compilation", () => {
    const monitor = new QualityMonitor({ initialTier: "high", ...options });

    feed(monitor, 2, 500 / 3);
    expect(feed(monitor, 5, fast)).toBe("stable");
  });

  it("downgrades once, then falls back if the low tier is still slow", () => {
    const monitor = new QualityMonitor({ initialTier: "high", ...options });

    expect(feed(monitor, 7, slow)).toBe("downgrade");
    expect(monitor.tier).toBe("low");
    expect(feed(monitor, 7, slow)).toBe("fallback");
  });

  it("falls back straight away when starting on the low tier", () => {
    const monitor = new QualityMonitor({ initialTier: "low", ...options });

    expect(feed(monitor, 7, slow)).toBe("fallback");
  });

  it("restarts the sample after a long gap instead of counting it", () => {
    const monitor = new QualityMonitor({ initialTier: "high", ...options });

    feed(monitor, 5, fast);
    expect(monitor.addFrame(2000)).toBe("measuring");
    expect(feed(monitor, 6, fast)).toBe("measuring");
    expect(monitor.addFrame(fast)).toBe("stable");
  });
});

import { describe, expect, it, vi } from "vitest";
import { PlaybackController } from "./playback";

function visibleController(reducedMotion = false) {
  const controller = new PlaybackController({ reducedMotion });
  controller.setInView(true);
  return controller;
}

describe("PlaybackController", () => {
  it("runs by default once in view", () => {
    const controller = new PlaybackController({ reducedMotion: false });
    expect(controller.snapshot).toEqual({ paused: false, running: false });

    controller.setInView(true);
    expect(controller.snapshot).toEqual({ paused: false, running: true });
  });

  it("starts paused when reduced motion is preferred, but the user can play", () => {
    const controller = visibleController(true);
    expect(controller.snapshot).toEqual({ paused: true, running: false });

    controller.toggle();
    expect(controller.snapshot).toEqual({ paused: false, running: true });
  });

  it("pauses again when reduced motion is switched on mid-session", () => {
    const controller = visibleController();
    controller.toggle();
    controller.toggle();
    expect(controller.snapshot.running).toBe(true);

    controller.setReducedMotion(true);
    expect(controller.snapshot).toEqual({ paused: true, running: false });
  });

  it("keeps the user's pause when reduced motion is switched off", () => {
    const controller = visibleController();
    controller.toggle();

    controller.setReducedMotion(false);
    expect(controller.snapshot).toEqual({ paused: true, running: false });
  });

  it("stops rendering while offscreen or in a hidden tab without changing intent", () => {
    const controller = visibleController();

    controller.setPageVisible(false);
    expect(controller.snapshot).toEqual({ paused: false, running: false });

    controller.setPageVisible(true);
    controller.setInView(false);
    expect(controller.snapshot).toEqual({ paused: false, running: false });
  });

  it("notifies listeners only when the snapshot changes", () => {
    const controller = visibleController();
    const listener = vi.fn();
    controller.onChange(listener);

    controller.setInView(true);
    expect(listener).not.toHaveBeenCalled();

    controller.toggle();
    expect(listener).toHaveBeenCalledExactlyOnceWith({
      paused: true,
      running: false,
    });
  });
});

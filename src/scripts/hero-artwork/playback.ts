type Intent = "play" | "pause";

export interface PlaybackSnapshot {
  /** The user-facing intent shown by the pause button. */
  paused: boolean;
  /** Whether frames should actually be rendered right now. */
  running: boolean;
}

/**
 * Decides whether the hero animation should run. Reduced motion sets the
 * default intent; an explicit user choice overrides it until reduced motion
 * is switched back on.
 */
export class PlaybackController {
  #reducedMotion: boolean;
  #userIntent: Intent | null = null;
  #inView = false;
  #pageVisible = true;
  #listeners = new Set<(snapshot: PlaybackSnapshot) => void>();

  constructor({ reducedMotion }: { reducedMotion: boolean }) {
    this.#reducedMotion = reducedMotion;
  }

  get snapshot(): PlaybackSnapshot {
    const intent = this.#userIntent ?? (this.#reducedMotion ? "pause" : "play");
    return {
      paused: intent === "pause",
      running: intent === "play" && this.#inView && this.#pageVisible,
    };
  }

  onChange(listener: (snapshot: PlaybackSnapshot) => void): () => void {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  toggle(): void {
    this.#update(() => {
      this.#userIntent = this.snapshot.paused ? "play" : "pause";
    });
  }

  setReducedMotion(reducedMotion: boolean): void {
    this.#update(() => {
      this.#reducedMotion = reducedMotion;
      if (reducedMotion) {
        this.#userIntent = null;
      }
    });
  }

  setInView(inView: boolean): void {
    this.#update(() => {
      this.#inView = inView;
    });
  }

  setPageVisible(pageVisible: boolean): void {
    this.#update(() => {
      this.#pageVisible = pageVisible;
    });
  }

  #update(mutate: () => void): void {
    const before = this.snapshot;
    mutate();
    const after = this.snapshot;
    if (before.paused !== after.paused || before.running !== after.running) {
      this.#listeners.forEach((listener) => listener(after));
    }
  }
}

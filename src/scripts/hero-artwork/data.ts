// Coordinates are in pixels of src/assets/hero-artwork.jpg, measured from the
// baked render so the live layers sit on top of their baked counterparts.

export const IMAGE_SIZE = { width: 928, height: 1152 } as const;

export interface RingSpec {
  cx: number;
  cy: number;
  /** Semi-axes of the ellipse through the middle of the glowing band. */
  rx: number;
  ry: number;
  /** Clockwise rotation in radians, with y pointing down. */
  rotation: number;
  bandWidth: number;
  haloWidth: number;
}

const degrees = (value: number) => (value * Math.PI) / 180;

export const RINGS: readonly [RingSpec, RingSpec] = [
  {
    cx: 348.4,
    cy: 396.2,
    rx: 134,
    ry: 82,
    rotation: degrees(-36.3),
    bandWidth: 11,
    haloWidth: 30,
  },
  {
    cx: 663.5,
    cy: 700.5,
    rx: 88,
    ry: 56,
    rotation: degrees(-52.1),
    bandWidth: 8,
    haloWidth: 22,
  },
];

export interface FilamentSpec {
  points: readonly (readonly [number, number])[];
  /** Ring that flares when a pulse arrives at the end of this filament. */
  target: 0 | 1 | null;
  /** Filament a pulse continues along after reaching the end. */
  next: number | null;
}

export const FILAMENTS: readonly FilamentSpec[] = [
  {
    points: [
      [579, 346],
      [615, 394],
      [610, 417],
      [634, 465],
      [616, 493],
      [625, 522],
      [623, 563],
      [642, 590],
      [646, 664],
    ],
    target: 1,
    next: null,
  },
  {
    points: [
      [651, 406],
      [652, 435],
      [656, 460],
      [652, 503],
      [654, 530],
      [660, 569],
      [642, 590],
      [646, 664],
    ],
    target: 1,
    next: null,
  },
  {
    points: [
      [339, 772],
      [371, 766],
      [398, 757],
      [429, 754],
      [463, 744],
      [501, 731],
      [535, 719],
      [563, 720],
      [600, 714],
    ],
    target: 1,
    next: null,
  },
  {
    points: [
      [479, 599],
      [461, 629],
      [437, 625],
      [404, 665],
      [366, 718],
      [353, 738],
      [339, 772],
    ],
    target: null,
    next: 2,
  },
  {
    points: [
      [228, 547],
      [281, 537],
      [319, 528],
      [358, 525],
      [389, 509],
      [433, 505],
      [459, 459],
    ],
    target: 0,
    next: null,
  },
  {
    points: [
      [168, 382],
      [221, 294],
      [283, 224],
      [335, 241],
      [368, 245],
      [386, 259],
      [508, 340],
    ],
    target: 0,
    next: null,
  },
];

// Bright wireframe vertices, ordered brightest first so lower quality tiers
// can take a prefix.
// prettier-ignore
export const TWINKLE_POINTS: readonly (readonly [number, number])[] = [
  [616, 493], [168, 382], [615, 394], [671, 698], [366, 718], [371, 766],
  [651, 406], [652, 435], [623, 563], [461, 629], [404, 665], [398, 757],
  [579, 346], [654, 530], [642, 590], [437, 625], [535, 719], [429, 754],
  [646, 674], [632, 712], [463, 744], [501, 731], [610, 417], [656, 460],
  [652, 503], [200, 511], [508, 340], [339, 772], [587, 478], [660, 569],
  [353, 738], [256, 307], [634, 465], [563, 720], [625, 522], [479, 599],
  [304, 292], [368, 245], [510, 419], [433, 505], [310, 549], [283, 224],
  [389, 509], [762, 680], [310, 269], [319, 528], [276, 278], [337, 275],
  [386, 259], [248, 337], [200, 392], [335, 241], [358, 525], [349, 345],
  [277, 440], [223, 352], [436, 477], [228, 547], [212, 372], [170, 453],
  [281, 537], [295, 246], [364, 439], [349, 457], [459, 459], [221, 294],
  [396, 391], [390, 417], [326, 442], [311, 372],
];

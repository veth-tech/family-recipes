/**
 * Decorative pixel-cloud field behind all content.
 *
 * Five cloud SVGs (`public/cloud-1..4.svg`, `public/cloud-6.svg`) are scattered
 * at random positions, sizes, and opacities. Placement is computed once per
 * mount in a seeded pass, so a re-render does not reshuffle the page while each
 * visit still gets a different arrangement.
 *
 * Fixed and pointer-events-none with no rotation: the clouds sit axis-aligned
 * in the margins and gutters behind every element on the page. Each one drifts
 * gently on its own path (see `.cloud-float` in `global.css`).
 *
 * Phones get fewer and smaller clouds — the page has no gutters at that width,
 * so a desktop-sized field reads as clutter behind the text. Both sets are
 * rendered and swapped by CSS breakpoint rather than a JS width check, since
 * this route tree still renders on the server where `window` is unavailable.
 */
import { useMemo } from "react";

const CLOUD_SOURCES = [
  "/cloud-1.svg",
  "/cloud-2.svg",
  "/cloud-3.svg",
  "/cloud-4.svg",
  "/cloud-6.svg",
] as const;

/** Instance count and width per breakpoint (Tailwind `lg` = 1024px). */
const DESKTOP_COUNT = 5;
const MOBILE_COUNT = 4;

const DESKTOP_WIDTH: [number, number] = [120, 300];
const MOBILE_WIDTH: [number, number] = [70, 140];

/** Opacity window. The clouds carry their own pale fills, so anything under
 * ~0.15 disappears into the cream background. */
const MIN_OPACITY = 0.15;
const MAX_OPACITY = 0.42;

/** Float path: mostly horizontal, with a small vertical sway. */
const MIN_DRIFT_X = 8;
const MAX_DRIFT_X = 22;
const MIN_DRIFT_Y = 2;
const MAX_DRIFT_Y = 6;

/** Seconds per full out-and-back cycle. Slow enough to read as ambient. */
const MIN_DURATION = 18;
const MAX_DURATION = 34;

type Side = "left" | "right";

type PlacedCloud = {
  src: string;
  width: number;
  opacity: number;
  top: string;
  side: Side;
  offset: string;
  driftX: number;
  driftY: number;
  duration: number;
  /** Negative start offset, so clouds begin mid-cycle and never drift in sync. */
  delay: number;
};

/** Small deterministic PRNG so one mount maps to one layout. */
function mulberry32(seed: number) {
  return function random() {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function placeClouds(
  count: number,
  [minWidth, maxWidth]: [number, number],
  seedOffset: number,
): PlacedCloud[] {
  const random = mulberry32((Date.now() & 0xffffffff) + seedOffset);
  const between = (min: number, max: number) => min + random() * (max - min);

  return Array.from({ length: count }, (_, i) => {
    // Anchor to an evenly spaced vertical band so clouds spread down the page
    // instead of clustering wherever the random draws happen to land.
    const band = (i / count) * 90;
    const duration = Math.round(between(MIN_DURATION, MAX_DURATION));

    return {
      src: CLOUD_SOURCES[i % CLOUD_SOURCES.length],
      width: Math.round(between(minWidth, maxWidth)),
      opacity: Number(between(MIN_OPACITY, MAX_OPACITY).toFixed(2)),
      top: `${Math.round(band + between(-4, 4))}%`,
      side: random() > 0.45 ? "left" : "right",
      offset: `${Math.round(between(-6, 14))}%`,
      // Sign flips so neighbouring clouds don't drift the same way.
      driftX: Math.round(between(MIN_DRIFT_X, MAX_DRIFT_X)) * (random() > 0.5 ? 1 : -1),
      driftY: Math.round(between(MIN_DRIFT_Y, MAX_DRIFT_Y)),
      duration,
      delay: -Math.round(between(0, duration)),
    };
  });
}

function CloudField({
  clouds,
  className,
}: {
  clouds: PlacedCloud[];
  className: string;
}) {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none fixed inset-0 z-0 overflow-hidden ${className}`}
    >
      {clouds.map((cloud, i) => (
        <img
          key={i}
          src={cloud.src}
          alt=""
          className="cloud-float absolute select-none"
          style={{
            top: cloud.top,
            [cloud.side]: cloud.offset,
            width: cloud.width,
            opacity: cloud.opacity,
            "--drift-x": `${cloud.driftX}px`,
            "--drift-y": `${cloud.driftY}px`,
            "--float-duration": `${cloud.duration}s`,
            "--float-delay": `${cloud.delay}s`,
          } as React.CSSProperties}
        />
      ))}
    </div>
  );
}

export function PixelClouds() {
  // Different seeds keep the two layouts from sharing the same arrangement.
  const mobileClouds = useMemo(() => placeClouds(MOBILE_COUNT, MOBILE_WIDTH, 1), []);
  const desktopClouds = useMemo(
    () => placeClouds(DESKTOP_COUNT, DESKTOP_WIDTH, 2),
    [],
  );

  return (
    <>
      <CloudField clouds={mobileClouds} className="lg:hidden" />
      <CloudField clouds={desktopClouds} className="hidden lg:block" />
    </>
  );
}

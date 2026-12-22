"use client";

import type { CSSProperties } from "react";
import { useEffect, useMemo, useState } from "react";

/** Grid cell sizes, so the blueprint keeps breathing room at every width. */
const CELL_DESKTOP = 60;
const CELL_TABLET = 48;
const CELL_MOBILE = 36;

/** One build cycle: draw the footprint, stack the floors, then fade away. */
const BUILD_DURATION = 7200;
/** Each viewport uses a unique subset of these blueprints. */
const BUILD_KINDS = [
  "plan",
  "stack",
  "orbit",
  "frame",
  "network",
  "wave",
  "hex",
  "compass",
  "spiral",
  "ripple",
] as const;

type GridSize = { width: number; height: number; cell: number };

type BuildKind = (typeof BUILD_KINDS)[number];

type BuildSite = {
  left: number;
  top: number;
  kind: BuildKind;
  size: number;
  rotation: number;
  opacity: number;
  /** Negative phase offset, so sites sit at different points of the build. */
  delay: number;
  duration: number;
};

type GridScene = {
  cell: number;
  columns: number;
  rows: number;
  animationHeight: number;
  /** Unique blueprints zigzag through the top section's outer margins. */
  buildings: BuildSite[];
};

function cellSize(width: number): number {
  if (width >= 1024) return CELL_DESKTOP;
  if (width >= 640) return CELL_TABLET;
  return CELL_MOBILE;
}

/** Seeded PRNG keeps a randomized scene stable between renders. */
function seededRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Places unique blueprints across the hero, alternating between both edges
 * and the center with randomized spacing for a loose zigzag.
 */
function buildScene({ width, height, cell }: GridSize, seed: number): GridScene {
  const random = seededRandom(seed ^ width ^ height);
  const columns = Math.max(2, Math.floor(width / cell));
  const rows = Math.max(2, Math.floor(height / cell));
  const animationHeight = height * 0.68;
  const buildCount = Math.min(
    BUILD_KINDS.length,
    Math.max(3, Math.floor(animationHeight / 85)),
  );
  const leftFirst = random() < 0.5;
  const lanes = leftFirst
    ? [0.12, 0.88, 0.5, 0.88, 0.12, 0.5]
    : [0.88, 0.12, 0.5, 0.12, 0.88, 0.5];
  const availableKinds = [...BUILD_KINDS];
  for (let index = availableKinds.length - 1; index > 0; index--) {
    const swapIndex = Math.floor(random() * (index + 1));
    [availableKinds[index], availableKinds[swapIndex]] = [
      availableKinds[swapIndex],
      availableKinds[index],
    ];
  }

  const buildings: BuildSite[] = [];
  const topMargin = Math.min(cell * 1.5, animationHeight * 0.12);
  const rowSpace = Math.max(1, animationHeight - topMargin * 2) / buildCount;
  for (let index = 0; index < buildCount; index++) {
    const side = lanes[index % lanes.length];
    const size = Math.min(
      cell * (0.9 + random() * 0.45),
      animationHeight / (buildCount * 1.35),
    );
    const horizontalJitter = (random() - 0.5) * 0.08;
    const edge = size / 2 + cell * 0.35;
    const left = Math.min(
      Math.max(width * (side + horizontalJitter), edge),
      width - edge,
    );
    const top =
      topMargin + (index + 0.5 + (random() - 0.5) * 0.6) * rowSpace;
    const duration = BUILD_DURATION + Math.round(random() * 1800);

    buildings.push({
      left,
      top,
      kind: availableKinds[index],
      size,
      rotation: Math.round((random() - 0.5) * 28),
      opacity: side > 0.35 && side < 0.65 ? 0.32 : 0.68,
      delay: -Math.round(random() * duration),
      duration,
    });
  }

  return {
    cell,
    columns,
    rows,
    animationHeight,
    buildings,
  };
}

type BuildBlueprintProps = { site: BuildSite };

/** One unique animated motif drawn in a 100x100 blueprint viewport. */
function BuildBlueprint({ site }: BuildBlueprintProps) {
  const timing = (offset = 0): CSSProperties => ({
    animationDuration: `${site.duration}ms`,
    animationDelay: `${site.delay + offset}ms`,
  });

  if (site.kind === "plan") {
    return (
      <svg viewBox="0 0 100 100">
        <path
          pathLength={100}
          className="animated-grid-build-line"
          d="M14 86 V30 H42 V14 H86 V86 Z"
          style={timing()}
        />
        <path
          pathLength={100}
          className="animated-grid-build-line animated-grid-build-line-late"
          d="M42 30 V58 M14 58 H42 M42 58 H86 M64 30 V86"
          style={timing()}
        />
        <rect
          className="animated-grid-build-fill"
          x="18"
          y="34"
          width="20"
          height="20"
          style={timing()}
        />
        <rect
          className="animated-grid-build-fill"
          x="48"
          y="62"
          width="34"
          height="20"
          style={timing()}
        />
        <circle
          className="animated-grid-build-flash"
          cx="42"
          cy="30"
          r="1.8"
          style={timing()}
        />
      </svg>
    );
  }

  if (site.kind === "stack") {
    return (
      <svg viewBox="0 0 100 100">
        <path
          pathLength={100}
          className="animated-grid-build-line"
          d="M50 88 V16"
          style={timing()}
        />
        {[0, 1, 2].map((floor) => (
          <g key={floor} transform={`translate(0, ${(2 - floor) * 16})`}>
            <path
              className="animated-grid-build-plate"
              d="M50 30 L84 47 L50 64 L16 47 Z"
              style={timing(floor * 280)}
            />
          </g>
        ))}
        <circle
          className="animated-grid-build-flash"
          cx="50"
          cy="16"
          r="1.8"
          style={timing(860)}
        />
      </svg>
    );
  }

  if (site.kind === "orbit") {
    return (
      <svg viewBox="0 0 100 100">
        <path
          pathLength={100}
          className="animated-grid-build-line"
          d="M50 18 A32 32 0 1 1 49.9 18"
          style={timing()}
        />
        <ellipse
          pathLength={100}
          className="animated-grid-build-line animated-grid-build-line-late"
          cx="50"
          cy="50"
          rx="32"
          ry="15"
          transform="rotate(-35 50 50)"
          style={timing(280)}
        />
        <circle
          className="animated-grid-build-flash"
          cx="50"
          cy="50"
          r="2.5"
          style={timing(600)}
        />
        <circle
          className="animated-grid-build-orbit-satellite"
          cx="50"
          cy="18"
          r="2.4"
          style={timing()}
        />
      </svg>
    );
  }

  if (site.kind === "network") {
    return (
      <svg viewBox="0 0 100 100">
        <path
          pathLength={100}
          className="animated-grid-build-line"
          d="M18 72 L36 34 L62 64 L82 24 M36 34 L76 82"
          style={timing()}
        />
        {[
          [18, 72],
          [36, 34],
          [62, 64],
          [82, 24],
          [76, 82],
        ].map(([cx, cy], index) => (
          <circle
            key={`${cx}-${cy}`}
            className="animated-grid-build-flash"
            cx={cx}
            cy={cy}
            r="3"
            style={timing(index * 180)}
          />
        ))}
      </svg>
    );
  }

  if (site.kind === "wave") {
    return (
      <svg viewBox="0 0 100 100">
        {[34, 50, 66].map((y, index) => (
          <path
            key={y}
            pathLength={100}
            className="animated-grid-build-line"
            d={`M14 ${y} C28 ${y - 18} 38 ${y + 18} 52 ${y} S76 ${y - 18} 86 ${y}`}
            style={timing(index * 240)}
          />
        ))}
        <circle
          className="animated-grid-build-flash"
          cx="86"
          cy="50"
          r="2.4"
          style={timing(720)}
        />
      </svg>
    );
  }

  if (site.kind === "hex") {
    return (
      <svg viewBox="0 0 100 100">
        <path
          pathLength={100}
          className="animated-grid-build-line"
          d="M50 12 L84 31 V69 L50 88 L16 69 V31 Z"
          style={timing()}
        />
        <path
          pathLength={100}
          className="animated-grid-build-line animated-grid-build-line-late"
          d="M50 31 L67 40 V60 L50 69 L33 60 V40 Z"
          style={timing(320)}
        />
        <circle
          className="animated-grid-build-flash"
          cx="50"
          cy="50"
          r="3"
          style={timing(640)}
        />
      </svg>
    );
  }

  if (site.kind === "compass") {
    return (
      <svg viewBox="0 0 100 100">
        <circle
          pathLength={100}
          className="animated-grid-build-line"
          cx="50"
          cy="50"
          r="34"
          style={timing()}
        />
        <path
          pathLength={100}
          className="animated-grid-build-line animated-grid-build-line-late"
          d="M50 18 L58 46 L82 50 L58 54 L50 82 L42 54 L18 50 L42 46 Z"
          style={timing(280)}
        />
        <circle
          className="animated-grid-build-flash"
          cx="50"
          cy="50"
          r="2.6"
          style={timing(560)}
        />
      </svg>
    );
  }

  if (site.kind === "spiral") {
    return (
      <svg viewBox="0 0 100 100">
        <path
          pathLength={100}
          className="animated-grid-build-line"
          d="M50 50 C66 50 66 34 50 34 C28 34 28 66 50 66 C78 66 78 22 50 22 C16 22 16 78 50 78"
          style={timing()}
        />
        <circle
          className="animated-grid-build-flash"
          cx="50"
          cy="50"
          r="2.8"
          style={timing(520)}
        />
      </svg>
    );
  }

  if (site.kind === "ripple") {
    return (
      <svg viewBox="0 0 100 100">
        {[14, 25, 36].map((radius, index) => (
          <circle
            key={radius}
            pathLength={100}
            className={
              index === 1
                ? "animated-grid-build-line animated-grid-build-line-late"
                : "animated-grid-build-line"
            }
            cx="50"
            cy="50"
            r={radius}
            style={timing(index * 300)}
          />
        ))}
        <circle
          className="animated-grid-build-flash"
          cx="50"
          cy="50"
          r="2.6"
          style={timing(700)}
        />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 100 100">
      <rect
        pathLength={100}
        className="animated-grid-build-line"
        x="16"
        y="16"
        width="68"
        height="68"
        rx="15"
        style={timing()}
      />
      <rect
        pathLength={100}
        className="animated-grid-build-line animated-grid-build-line-late"
        x="34"
        y="34"
        width="32"
        height="32"
        rx="7"
        style={timing(320)}
      />
      <circle
        className="animated-grid-build-flash"
        cx="50"
        cy="50"
        r="2.4"
        style={timing(640)}
      />
    </svg>
  );
}

/**
 * Fixed decorative grid with unique animated blueprints along the top
 * section's outer edges. It ignores pointer input so the showcase scrolls
 * normally.
 */
export function AnimatedGridBackground() {
  const [grid, setGrid] = useState<GridSize | null>(null);
  const [sceneSeed, setSceneSeed] = useState<number | null>(null);

  useEffect(() => {
    let frame = 0;
    const seed = new Uint32Array(1);
    window.crypto.getRandomValues(seed);
    const seedFrame = requestAnimationFrame(() => setSceneSeed(seed[0]));

    const measure = () => {
      const next: GridSize = {
        width: window.innerWidth,
        height: window.innerHeight,
        cell: cellSize(window.innerWidth),
      };
      setGrid((current) =>
        current &&
        current.width === next.width &&
        current.height === next.height &&
        current.cell === next.cell
          ? current
          : next,
      );
    };

    // Resizing throttles to a frame so dragging a window does not rebuild the
    // scene on every pixel.
    const onResize = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        measure();
      });
    };

    measure();
    window.addEventListener("resize", onResize);
    window.addEventListener("orientationchange", onResize);

    return () => {
      window.removeEventListener("resize", onResize);
      window.removeEventListener("orientationchange", onResize);
      if (frame) cancelAnimationFrame(frame);
      cancelAnimationFrame(seedFrame);
    };
  }, []);

  const scene = useMemo(
    () => (grid && sceneSeed !== null ? buildScene(grid, sceneSeed) : null),
    [grid, sceneSeed],
  );
  const cell = grid?.cell ?? CELL_DESKTOP;

  return (
    <div
      aria-hidden="true"
      className="animated-grid pointer-events-none absolute inset-x-0 top-0 z-0 h-dvh overflow-hidden"
      style={{ "--grid-cell": `${cell}px` } as CSSProperties}
    >
      <div className="animated-grid-lines absolute inset-0" />

      <div className="animated-grid-haze animated-grid-haze-a" />
      <div className="animated-grid-haze animated-grid-haze-b" />

      {scene ? (
        <>
          <div
            className="animated-grid-motion-zone"
            style={{ height: scene.animationHeight }}
          >
            <div className="animated-grid-scan animated-grid-scan-down">
              <span className="animated-grid-scan-line animated-grid-scan-line-horizontal" />
            </div>
            <div className="animated-grid-scan animated-grid-scan-right">
              <span className="animated-grid-scan-line animated-grid-scan-line-vertical" />
            </div>
          </div>

          {scene.buildings.map((site) => (
            <div
              key={`build-${site.left}-${site.top}`}
              className="animated-grid-build"
              style={
                {
                  left: site.left,
                  top: site.top,
                  "--build-size": `${site.size}px`,
                  "--build-rotation": `${site.rotation}deg`,
                  "--build-opacity": site.opacity,
                } as CSSProperties
              }
            >
              <BuildBlueprint site={site} />
            </div>
          ))}
        </>
      ) : null}

      <span className="animated-grid-crosshair animated-grid-crosshair-tl" />
      <span className="animated-grid-crosshair animated-grid-crosshair-tr" />
      <span className="animated-grid-crosshair animated-grid-crosshair-bl" />
      <span className="animated-grid-crosshair animated-grid-crosshair-br" />

      <span className="animated-grid-meta animated-grid-meta-tl">
        GRID {String(cell).padStart(3, "0")}
      </span>
      <span className="animated-grid-meta animated-grid-meta-tr hidden sm:flex">
        SECTOR 04
      </span>
      <span className="animated-grid-meta animated-grid-meta-bl hidden sm:flex">
        X {String((scene?.columns ?? 0) * cell).padStart(4, "0")}
      </span>
      <span className="animated-grid-meta animated-grid-meta-br">
        Y {String((scene?.rows ?? 0) * cell).padStart(4, "0")}
      </span>
    </div>
  );
}

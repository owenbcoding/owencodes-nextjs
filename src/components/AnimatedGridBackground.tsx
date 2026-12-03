"use client";

import type { CSSProperties } from "react";
import { useEffect, useMemo, useState } from "react";

/** Grid cell sizes, so the blueprint keeps breathing room at every width. */
const CELL_DESKTOP = 60;
const CELL_TABLET = 48;
const CELL_MOBILE = 36;

/** How long one scan sweep takes, shared with the dots it lights up. */
const SCAN_DOWN_MS = 8000;
const SCAN_RIGHT_MS = 11000;

/** One build cycle: draw the footprint, stack the floors, then fade away. */
const BUILD_DURATION = 7200;
/** Construction-site variants, cycled so the page mixes plans and towers. */
const BUILD_KINDS = ["plan", "stack", "skyline", "frame"] as const;

type GridSize = { width: number; height: number; cell: number };

type Marker = { left: number; top: number; delay: number; duration: number };

type ClusterSquare = { delay: number; drift: boolean };

type Cluster = {
  left: number;
  top: number;
  duration: number;
  squares: ClusterSquare[];
};

type BuildKind = (typeof BUILD_KINDS)[number];

type BuildSite = {
  left: number;
  top: number;
  kind: BuildKind;
  /** Negative phase offset, so sites sit at different points of the build. */
  delay: number;
  duration: number;
};

type GridScene = {
  cell: number;
  columns: number;
  rows: number;
  pulses: Marker[];
  clusters: Cluster[];
  /** Tiny blueprints being built inside a 2x2 block of cells each. */
  buildings: BuildSite[];
  /** Dots riding the line that sweeps down the page, one per column. */
  downSweep: Marker[];
  /** Dots riding the line that sweeps across the page, one per row. */
  rightSweep: Marker[];
};

function cellSize(width: number): number {
  if (width >= 1024) return CELL_DESKTOP;
  if (width >= 640) return CELL_TABLET;
  return CELL_MOBILE;
}

/** Deterministic PRNG, so the ambient markers keep their spots on re-render. */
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
 * Spreads a handful of animated details over the grid: intersection pulses in
 * one vertical strip each so they never bunch in a corner, a few square
 * clusters, and the dots the scan sweeps light up in sequence.
 */
function buildScene({ width, height, cell }: GridSize): GridScene {
  const random = seededRandom(0x9e3d1c);
  const columns = Math.max(2, Math.floor(width / cell));
  const rows = Math.max(2, Math.floor(height / cell));
  const dense = cell >= CELL_DESKTOP;
  const pulseCount = dense ? 12 : cell >= CELL_TABLET ? 8 : 5;
  const clusterCount = dense ? 4 : cell >= CELL_TABLET ? 3 : 2;

  const pulses: Marker[] = [];
  for (let index = 0; index < pulseCount; index++) {
    const stripStart = Math.floor((index * columns) / pulseCount);
    const stripEnd = Math.max(
      stripStart + 1,
      Math.floor(((index + 1) * columns) / pulseCount),
    );
    const column = stripStart + Math.floor(random() * (stripEnd - stripStart));
    const row = 1 + Math.floor(random() * Math.max(rows - 1, 1));

    pulses.push({
      left: column * cell,
      top: row * cell,
      // Negative delays drop each pulse into the middle of its own cycle, so
      // the page never starts out with everything firing at once.
      delay: -Math.round(random() * 8000),
      duration: 6000 + Math.round(random() * 3000),
    });
  }

  const clusters: Cluster[] = [];
  for (let index = 0; index < clusterCount; index++) {
    const column = 2 + Math.floor(random() * Math.max(columns - 4, 1));
    const row = 2 + Math.floor(random() * Math.max(rows - 4, 1));

    clusters.push({
      left: column * cell,
      top: row * cell,
      duration: 18000 + Math.round(random() * 5000),
      squares: Array.from({ length: 4 }, (_, square) => ({
        delay: square * 160,
        // One square in every cluster slides along a grid line.
        drift: square === 3 && random() > 0.4,
      })),
    });
  }

  // One site per vertical strip keeps the builds spread across the page
  // instead of clumping wherever the random walk happens to land.
  const buildCount = dense ? 10 : cell >= CELL_TABLET ? 7 : 4;
  const buildings: BuildSite[] = [];
  for (let index = 0; index < buildCount; index++) {
    const stripStart = Math.floor((index * columns) / buildCount);
    const stripEnd = Math.max(
      stripStart + 1,
      Math.floor(((index + 1) * columns) / buildCount),
    );
    const column = stripStart + Math.floor(random() * (stripEnd - stripStart));
    const row = 2 + Math.floor(random() * Math.max(rows - 4, 1));
    const duration = BUILD_DURATION + Math.round(random() * 1800);

    buildings.push({
      left: column * cell,
      top: row * cell,
      kind: BUILD_KINDS[Math.floor(random() * BUILD_KINDS.length)],
      delay: -Math.round(random() * duration),
      duration,
    });
  }

  const downSweep: Marker[] = Array.from({ length: columns }, (_, column) => ({
    left: column * cell,
    top: 0,
    delay: Math.round((column / columns) * SCAN_DOWN_MS),
    duration: SCAN_DOWN_MS,
  }));

  const rightSweep: Marker[] = Array.from({ length: rows }, (_, row) => ({
    left: 0,
    top: row * cell,
    delay: Math.round((row / rows) * SCAN_RIGHT_MS),
    duration: SCAN_RIGHT_MS,
  }));

  return {
    cell,
    columns,
    rows,
    pulses,
    clusters,
    buildings,
    downSweep,
    rightSweep,
  };
}

type BuildBlueprintProps = { site: BuildSite };

/**
 * One construction site drawn as a 100x100 blueprint. Every variant follows
 * the same rhythm: trace the structure, fill it in, hold, then fade, with the
 * child offsets keeping a single site's pieces in order.
 */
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

  if (site.kind === "skyline") {
    const bars = [
      { x: 18, height: 24 },
      { x: 34, height: 42 },
      { x: 50, height: 30 },
      { x: 66, height: 52 },
    ];

    return (
      <svg viewBox="0 0 100 100">
        <path
          pathLength={100}
          className="animated-grid-build-line"
          d="M14 86 H86"
          style={timing()}
        />
        {bars.map((bar, index) => (
          <rect
            key={bar.x}
            className="animated-grid-build-bar"
            x={bar.x}
            y={86 - bar.height}
            width="9"
            height={bar.height}
            style={timing(index * 240)}
          />
        ))}
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 100 100">
      {["M16 16 H84", "M84 16 V84", "M84 84 H16", "M16 84 V16"].map(
        (wall, index) => (
          <path
            key={wall}
            pathLength={100}
            className="animated-grid-build-line"
            d={wall}
            style={timing(index * 240)}
          />
        ),
      )}
      <rect
        className="animated-grid-build-fill"
        x="32"
        y="32"
        width="36"
        height="36"
        style={timing(720)}
      />
      <circle
        className="animated-grid-build-flash"
        cx="50"
        cy="50"
        r="2.2"
        style={timing(720)}
      />
    </svg>
  );
}

function sweepStyle(marker: Marker): CSSProperties {
  return {
    left: marker.left,
    top: marker.top,
    animationDelay: `${marker.delay}ms`,
    animationDuration: `${marker.duration}ms`,
  };
}

/**
 * Fixed, decorative engineering grid for the Projects page: thin blueprint
 * lines, a slow scan that crosses the page, ambient intersection pulses and
 * occasional square clusters. It ignores pointer input entirely, so the
 * showcase keeps its own scroll and the footer stays reachable.
 */
export function AnimatedGridBackground() {
  const [grid, setGrid] = useState<GridSize | null>(null);

  useEffect(() => {
    let frame = 0;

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

    // Resizing throttles to a frame, and only a breakpoint change rebuilds
    // the scene, so dragging a window never re-renders markers per pixel.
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
    };
  }, []);

  const scene = useMemo(() => (grid ? buildScene(grid) : null), [grid]);
  const cell = grid?.cell ?? CELL_DESKTOP;
  const clusterSquare = Math.round(cell * 0.26);
  const clusterGap = Math.round(cell * 0.08);
  const buildSize = cell * 2;

  return (
    <div
      aria-hidden="true"
      className="animated-grid pointer-events-none fixed inset-0 z-0 overflow-hidden"
      style={{ "--grid-cell": `${cell}px` } as CSSProperties}
    >
      <div className="animated-grid-lines absolute inset-0" />

      <div className="animated-grid-haze animated-grid-haze-a" />
      <div className="animated-grid-haze animated-grid-haze-b" />

      {scene ? (
        <>
          <div className="animated-grid-scan animated-grid-scan-down">
            <span className="animated-grid-scan-line animated-grid-scan-line-across" />
            {scene.downSweep.map((marker) => (
              <span
                key={`sweep-down-${marker.left}`}
                className="animated-grid-scan-dot"
                style={sweepStyle(marker)}
              />
            ))}
          </div>

          <div className="animated-grid-scan animated-grid-scan-right">
            <span className="animated-grid-scan-line animated-grid-scan-line-down" />
            {scene.rightSweep.map((marker) => (
              <span
                key={`sweep-right-${marker.top}`}
                className="animated-grid-scan-dot"
                style={sweepStyle(marker)}
              />
            ))}
          </div>

          {scene.pulses.map((pulse) => (
            <span
              key={`pulse-${pulse.left}-${pulse.top}`}
              className="animated-grid-pulse"
              style={{
                left: pulse.left,
                top: pulse.top,
                animationDelay: `${pulse.delay}ms`,
                animationDuration: `${pulse.duration}ms`,
              }}
            />
          ))}

          {scene.clusters.map((cluster) => (
            <div
              key={`cluster-${cluster.left}-${cluster.top}`}
              className="animated-grid-cluster"
              style={
                {
                  left: cluster.left,
                  top: cluster.top,
                  "--cluster-square": `${clusterSquare}px`,
                  "--cluster-gap": `${clusterGap}px`,
                } as CSSProperties
              }
            >
              {cluster.squares.map((square, index) => (
                <span
                  key={`cluster-${cluster.left}-${cluster.top}-${index}`}
                  className={`animated-grid-cluster-cell${
                    square.drift ? " animated-grid-cluster-cell-drift" : ""
                  }`}
                  style={{
                    animationDelay: `${square.delay}ms`,
                    animationDuration: `${cluster.duration}ms`,
                  }}
                />
              ))}
            </div>
          ))}

          {scene.buildings.map((site) => (
            <div
              key={`build-${site.left}-${site.top}`}
              className="animated-grid-build"
              style={
                {
                  left: site.left,
                  top: site.top,
                  "--build-size": `${buildSize}px`,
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

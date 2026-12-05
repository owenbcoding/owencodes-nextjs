"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { PROJECT_CATEGORY_LABELS, type Project } from "@/lib/projects";

/** After this much idle scroll time the row settles on the nearest project. */
const WHEEL_IDLE_MS = 140;

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

function projectUrlLabel(project: Project) {
  const href = project.link?.href ?? project.imageHref;
  if (href?.startsWith("http")) {
    return href.replace(/^https?:\/\//, "").replace(/\/$/, "");
  }
  return `owencodes.dev/projects/${project.slug}`;
}

function ProjectMedia({ project, featured }: { project: Project; featured: boolean }) {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (featured) {
      void video.play().catch(() => {});
    } else {
      video.pause();
    }
  }, [featured]);

  if (project.status === "live" && project.video) {
    return (
      <video
        ref={videoRef}
        className="absolute inset-0 h-full w-full object-cover"
        src={project.video}
        muted
        loop
        playsInline
        preload="auto"
        aria-hidden="true"
      />
    );
  }

  if (project.status === "live" && project.image) {
    return (
      <Image
        src={project.image}
        alt=""
        fill
        sizes="(max-width: 1152px) 100vw, 1120px"
        loading="eager"
        className="object-cover"
      />
    );
  }

  return (
    <div className="absolute inset-0 flex items-center justify-center bg-linear-to-br from-teal-950/90 via-slate-950 to-black px-4 text-center">
      <span className="theme-title-font text-sm font-medium text-teal-100/75">
        {project.statusLabel ?? (project.status === "coming-soon" ? "Planned" : "In development")}
      </span>
    </div>
  );
}

/** One preview in the sideways row: the browser frame and its artwork. */
function ShowcaseCard({
  project,
  featured,
  index,
  onSelect,
}: {
  project: Project;
  featured: boolean;
  index: number;
  onSelect: (index: number) => void;
}) {
  return (
    <article
      className="projects-card"
      data-project-surface=""
      data-slide={project.slug}
      aria-label={project.title}
      aria-roledescription="slide"
    >
      <div className="relative flex h-full w-full flex-col overflow-hidden rounded-xl border border-white/10 bg-slate-950">
        <div className="flex h-7 shrink-0 items-center gap-1.5 border-b border-white/10 bg-white/5 px-3">
          <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-white/25" />
          <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-white/20" />
          <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-white/15" />
          <span className="ml-2 min-w-0 flex-1 truncate rounded-full bg-black/50 px-2 py-0.5 text-[0.55rem] leading-none tracking-wide text-slate-400">
            {projectUrlLabel(project)}
          </span>
        </div>

        <div className="relative min-h-[12rem] w-full flex-1 overflow-hidden bg-slate-950">
          <ProjectMedia project={project} featured={featured} />
        </div>
      </div>

      {featured ? (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-xl ring-1 ring-teal-300/20"
        />
      ) : null}

      <button
        type="button"
        onClick={() => onSelect(index)}
        aria-label={`Show ${project.title}`}
        aria-current={featured ? "true" : undefined}
        className="absolute inset-0 z-10 cursor-pointer rounded-xl focus-visible:ring-2 focus-visible:ring-teal-300/70 focus-visible:outline-none"
      />
    </article>
  );
}

export function ProjectsShowcase({ projects }: { projects: Project[] }) {
  const count = projects.length;
  const [active, setActive] = useState(0);
  const stageRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const progressBarRef = useRef<HTMLDivElement>(null);
  /** Index the showcase scroller is currently parked on. */
  const activeRef = useRef(0);
  const snapTimerRef = useRef<number | null>(null);
  /** True while the scroller is easing itself onto a project. */
  const snappingRef = useRef(false);

  /** One card plus one gap: the distance between two projects. */
  const railStep = useCallback(() => {
    const track = trackRef.current;
    if (!track) return 1;
    const card = track.querySelector<HTMLElement>(".projects-card");
    const gap = Number.parseFloat(getComputedStyle(track).columnGap) || 0;
    return (card?.offsetWidth ?? track.clientWidth) + gap;
  }, []);

  /**
   * The row is scrubbed by the showcase's own scroll: one screen of it per
   * project. The old pinned effect, but the scroll it lives on belongs to the
   * showcase, so the page itself is never hijacked.
   */
  const syncRow = useCallback(() => {
    const stage = stageRef.current;
    const track = trackRef.current;
    if (!stage || !track) return;

    const maxIndex = Math.max(count - 1, 0);
    const screen = stage.clientHeight || 1;
    const progress =
      maxIndex > 0 ? clamp(stage.scrollTop / (screen * maxIndex), 0, 1) : 1;

    track.style.transform = `translate3d(${-progress * railStep() * maxIndex}px, 0, 0)`;

    const index = clamp(Math.round(progress * maxIndex), 0, maxIndex);
    activeRef.current = index;
    setActive((current) => (current === index ? current : index));

    if (progressBarRef.current) {
      progressBarRef.current.style.width = `${Math.max(4, progress * 100)}%`;
    }
  }, [count, railStep]);

  /** Settle the showcase scroll onto the nearest project once it goes quiet. */
  const snapToNearest = useCallback(() => {
    const stage = stageRef.current;
    if (!stage) return;

    const screen = stage.clientHeight || 1;
    const maxIndex = Math.max(count - 1, 0);
    const index = clamp(Math.round(stage.scrollTop / screen), 0, maxIndex);
    const target = index * screen;

    if (Math.abs(stage.scrollTop - target) < 2) return;

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    snappingRef.current = true;
    stage.scrollTo({ top: target, behavior: reduceMotion ? "auto" : "smooth" });
    window.setTimeout(() => {
      snappingRef.current = false;
      syncRow();
    }, 600);
  }, [count, syncRow]);

  /** Arrows and dots jump straight there, with no animated scroll. */
  const goTo = useCallback(
    (index: number) => {
      const stage = stageRef.current;
      if (!stage) return;

      if (snapTimerRef.current) window.clearTimeout(snapTimerRef.current);
      snappingRef.current = false;

      const screen = stage.clientHeight || 1;
      const next = clamp(index, 0, Math.max(count - 1, 0));
      stage.scrollTop = next * screen;
      syncRow();
    },
    [count, syncRow],
  );

  // Drive the row from the showcase scroll, then snap between projects.
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;

    let frame = 0;

    const onScroll = () => {
      if (!frame) {
        frame = requestAnimationFrame(() => {
          frame = 0;
          syncRow();
        });
      }

      if (snappingRef.current) return;
      if (snapTimerRef.current) window.clearTimeout(snapTimerRef.current);
      snapTimerRef.current = window.setTimeout(snapToNearest, WHEEL_IDLE_MS);
    };

    const onResize = () => {
      const screen = stage.clientHeight || 1;
      stage.scrollTop = clamp(activeRef.current, 0, Math.max(count - 1, 0)) * screen;
      syncRow();
    };

    stage.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);

    // Line the row up after the browser restores the showcase scroll position.
    frame = requestAnimationFrame(() => {
      frame = 0;
      syncRow();
    });

    return () => {
      stage.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      if (frame) cancelAnimationFrame(frame);
      if (snapTimerRef.current) window.clearTimeout(snapTimerRef.current);
    };
  }, [count, snapToNearest, syncRow]);

  /**
   * Only the project image drives the sideways scroll. Everywhere else on the
   * stage the wheel is handed to the page, so the footer stays reachable.
   */
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;

    const onWheel = (event: WheelEvent) => {
      if (event.ctrlKey) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest("[data-project-surface]")) return;

      event.preventDefault();
      window.scrollBy(0, event.deltaY);
    };

    stage.addEventListener("wheel", onWheel, { passive: false });
    return () => stage.removeEventListener("wheel", onWheel);
  }, []);

  // Touch: a sideways swipe on a project moves to the next or previous one.
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || count < 2) return;

    let startX = 0;
    let startY = 0;
    let tracking = false;

    const onTouchStart = (event: TouchEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target?.closest("[data-project-surface]") || event.touches.length !== 1) {
        tracking = false;
        return;
      }
      tracking = true;
      startX = event.touches[0].clientX;
      startY = event.touches[0].clientY;
    };

    const onTouchEnd = (event: TouchEvent) => {
      if (!tracking) return;
      tracking = false;

      const touch = event.changedTouches[0];
      if (!touch) return;

      const deltaX = touch.clientX - startX;
      const deltaY = touch.clientY - startY;
      if (Math.abs(deltaX) < 40 || Math.abs(deltaX) <= Math.abs(deltaY)) return;

      goTo(activeRef.current + (deltaX < 0 ? 1 : -1));
    };

    stage.addEventListener("touchstart", onTouchStart, { passive: true });
    stage.addEventListener("touchend", onTouchEnd, { passive: true });

    return () => {
      stage.removeEventListener("touchstart", onTouchStart);
      stage.removeEventListener("touchend", onTouchEnd);
    };
  }, [count, goTo]);

  // Arrow keys move between projects, the same way scrolling does.
  useEffect(() => {
    if (count < 2) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target?.isContentEditable) return;
      if (target && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return;
      if (event.key === " " && target?.closest("button, a")) return;

      switch (event.key) {
        case "ArrowDown":
        case "ArrowRight":
        case "PageDown":
        case " ":
          event.preventDefault();
          goTo(active + 1);
          break;
        case "ArrowUp":
        case "ArrowLeft":
        case "PageUp":
          event.preventDefault();
          goTo(active - 1);
          break;
        case "Home":
          event.preventDefault();
          goTo(0);
          break;
        case "End":
          event.preventDefault();
          goTo(count - 1);
          break;
        default:
          break;
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [active, count, goTo]);

  const activeProject = count > 0 ? projects[Math.min(active, count - 1)] : undefined;
  const progress = count > 1 ? active / (count - 1) : 1;

  return (
    <div
      ref={stageRef}
      className="projects-stage"
      role="region"
      aria-roledescription="carousel"
      aria-label="Project showcase"
    >
      <div className="projects-screen mx-auto flex w-full max-w-6xl flex-col px-4 pt-20 pb-4 sm:pt-24 sm:pb-6">
        <header className="shrink-0 text-center">
          <p className="theme-accent-text text-[0.72rem] font-semibold tracking-[0.3em] uppercase sm:text-[0.8rem]">
            Proof of work
          </p>
          <h1 className="theme-heading mt-1 text-3xl font-bold sm:text-4xl">Projects</h1>
          <p className="theme-muted-soft mx-auto mt-1.5 max-w-xl text-xs leading-relaxed sm:text-sm">
            Scroll to move through the sites, apps and stores I have designed and built.
          </p>
        </header>

        {activeProject ? (
          <section
            key={activeProject.slug}
            aria-label="Featured project details"
            className="page-fade-in relative z-30 mt-3 shrink-0 border-b border-white/10 pb-2"
          >
            <div className="flex items-end justify-between gap-4">
              <div className="min-w-0">
                <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="theme-accent-text rounded-full border border-teal-400/30 bg-teal-500/15 px-2 py-0.5 text-[0.55rem] font-semibold tracking-[0.14em] uppercase">
                    {activeProject.categoryLabel ?? PROJECT_CATEGORY_LABELS[activeProject.category]}
                  </span>
                  <h2 className="theme-heading min-w-0 truncate text-lg font-semibold sm:text-2xl">
                    {activeProject.title}
                  </h2>
                </div>
                <p className="theme-muted-soft mt-1 line-clamp-2 max-w-2xl text-xs leading-relaxed [@media(max-height:820px)]:line-clamp-1 sm:text-sm">
                  {activeProject.description}
                </p>
                <ul className="mt-1.5 hidden flex-wrap gap-1.5 sm:flex">
                  {activeProject.stacks.slice(0, 5).map((stack) => (
                    <li
                      key={`${activeProject.slug}-${stack}`}
                      className="theme-accent-text rounded-md bg-teal-500/15 px-2 py-1 text-[0.72rem] font-medium"
                    >
                      {stack}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => goTo(active - 1)}
                  disabled={active === 0}
                  aria-label="Previous project"
                  className="theme-muted flex h-9 w-9 items-center justify-center rounded-full border border-white/15 transition-colors duration-200 hover:border-teal-400/60 hover:text-teal-300 disabled:cursor-not-allowed disabled:opacity-35 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-400"
                >
                  <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="h-4 w-4">
                    <path d="M16 10H4m0 0 5-5m-5 5 5 5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
                <span className="theme-muted min-w-12 text-center text-xs tabular-nums">
                  {String(active + 1).padStart(2, "0")} /{String(count).padStart(2, "0")}
                </span>
                <button
                  type="button"
                  onClick={() => goTo(active + 1)}
                  disabled={active >= count - 1}
                  aria-label="Next project"
                  className="theme-muted flex h-9 w-9 items-center justify-center rounded-full border border-white/15 transition-colors duration-200 hover:border-teal-400/60 hover:text-teal-300 disabled:cursor-not-allowed disabled:opacity-35 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-400"
                >
                  <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="h-4 w-4">
                    <path d="M4 10h12m0 0-5-5m5 5-5 5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
                {activeProject.link ? (
                  <a
                    href={activeProject.link.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="theme-accent-text ml-1 hidden rounded-full border border-teal-400/40 bg-teal-500/10 px-3 py-2 text-xs font-semibold transition-colors duration-200 hover:border-teal-300/70 hover:text-teal-200 sm:inline-flex"
                  >
                    {activeProject.link.label}
                  </a>
                ) : null}
              </div>
            </div>
          </section>
        ) : null}

        {/* Sits under the divider line, so it stays visible while scrolling across. */}
        {count > 0 ? (
          <div className="relative z-20 mt-1 flex shrink-0 items-center gap-3">
            <span className="theme-muted text-[0.62rem] font-semibold tracking-[0.22em] uppercase">
              Scroll
            </span>
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/12">
              <div
                ref={progressBarRef}
                className="h-full rounded-full bg-teal-400/80"
                style={{ width: `${Math.max(4, progress * 100)}%` }}
              />
            </div>
            <div className="flex items-center gap-1.5">
              {projects.map((project, index) => (
                <button
                  key={`dot-${project.slug}`}
                  type="button"
                  onClick={() => goTo(index)}
                  aria-label={`Show ${project.title}`}
                  aria-current={index === active ? "true" : undefined}
                  className={`h-1.5 rounded-full transition-all duration-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-400 ${
                    index === active ? "w-5 bg-teal-300" : "w-1.5 bg-white/25 hover:bg-white/50"
                  }`}
                />
              ))}
            </div>
          </div>
        ) : null}

        <div className="relative z-0 mt-3 flex min-h-0 flex-1 overflow-hidden">
          <div ref={trackRef} className="projects-track" aria-live="off">
            {projects.map((project, index) => (
              <ShowcaseCard
                key={project.slug}
                project={project}
                featured={index === active}
                index={index}
                onSelect={goTo}
              />
            ))}
          </div>
        </div>
      </div>

      {/* One screen of showcase scroll per project keeps the page scroll free. */}
      <div
        aria-hidden="true"
        style={{ height: `${Math.max(count - 1, 0) * 100}dvh` }}
      />
    </div>
  );
}

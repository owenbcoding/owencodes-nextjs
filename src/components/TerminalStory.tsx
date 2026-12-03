"use client";

import { useEffect, useRef, useState } from "react";

/* ---------------------------------------------------------------------------
   Story data. Edit this array to change what the terminal says; the playback
   logic below reads it generically, so no other change is needed.

   - story:    a bold narration line printed between commands
   - command:  a shell command that gets typed, plus the output lines it prints
   - progress: an animated progress bar with a label
--------------------------------------------------------------------------- */

type OutputTone = "output" | "success" | "comment";

type StoryStep =
  | { kind: "story"; text: string }
  | {
      kind: "command";
      command: string;
      outputs?: {
        text: string;
        tone?: OutputTone;
        /** Extra beat before this line prints, for suspense. */
        pauseBeforeMs?: number;
      }[];
    }
  | { kind: "progress"; label: string; note?: string };

const PROMPT = "owen@leadscout ~ %";

const SCRIPT: StoryStep[] = [
  {
    kind: "story",
    text: "Idea on a Sunday. A SaaS that finds the leads actually worth your time.",
  },
  {
    kind: "command",
    command: "git clone git@github.com:owencodes/leadscout.git && cd leadscout",
    outputs: [
      { text: "Cloning into 'leadscout'...", tone: "output" },
      { text: "1 repo, 0 excuses.", tone: "success" },
    ],
  },
  {
    kind: "story",
    text: "Laravel and PHP on the API. React and TypeScript everywhere people touch.",
  },
  {
    kind: "command",
    command: "composer install",
    outputs: [
      { text: "Installing laravel/framework, sanctum, horizon...", tone: "output" },
      { text: "142 packages installed in 18.4s", tone: "output" },
      { text: "# PHP 8.3 · Laravel 11 · queues ready", tone: "comment" },
      { text: "OK", tone: "success" },
    ],
  },
  {
    kind: "command",
    command: "php artisan migrate --seed",
    outputs: [
      { text: "INFO  Running migrations...", tone: "output" },
      { text: "  users  leads  companies  subscriptions", tone: "output" },
      { text: "INFO  Seeded 12 demo workspaces", tone: "output" },
      { text: "PostgreSQL 16 · 4 tables live", tone: "success" },
    ],
  },
  {
    kind: "story",
    text: "Half the product is an agent that reads like a very patient analyst.",
  },
  {
    kind: "command",
    command: "php artisan agent:sync --provider=openai",
    outputs: [
      { text: "# CrewAI researcher → OpenAI analyst → scored lead", tone: "comment" },
      { text: "synced 240 companies, scored 1,180 contacts", tone: "output" },
      { text: "queue empty — no wasted tokens", tone: "success" },
    ],
  },
  {
    kind: "story",
    text: "Then the part nobody sees: a build that has to be boring.",
  },
  {
    kind: "command",
    command: "npm run build",
    outputs: [{ text: "TypeScript check passed · 0 errors", tone: "output" }],
  },
  { kind: "progress", label: "building production bundle", note: "React · TypeScript" },
  {
    kind: "command",
    command: "php artisan test",
    outputs: [
      { text: "PASS  Tests\\Feature\\SignupTest", tone: "output" },
      { text: "PASS  Tests\\Feature\\LeadScoringTest", tone: "output" },
      { text: "98 passed (241 assertions) · 2.14s", tone: "success" },
    ],
  },
  {
    kind: "story",
    text: "Green tests. Time to give it somewhere to live.",
  },
  {
    kind: "command",
    command: "docker compose up -d",
    outputs: [
      { text: "app  nginx  postgres  redis  worker", tone: "output" },
      { text: "5 containers running · all healthy", tone: "success" },
    ],
  },
  { kind: "progress", label: "pushing image to registry", note: "Docker · DigitalOcean" },
  {
    kind: "command",
    command: "ssh deploy@my-droplet && ./deploy.sh",
    outputs: [
      { text: "# Nginx reload → zero downtime release", tone: "comment" },
      { text: "latest image pulled · migrations applied", tone: "output" },
      { text: "leadscout.app is live", tone: "success" },
    ],
  },
  {
    kind: "story",
    text: "Now the only thing left is the moment it stops being a demo.",
  },
  {
    kind: "command",
    command: "tail -f storage/logs/signups.log",
    outputs: [
      { text: "following storage/logs/signups.log", tone: "comment" },
      {
        text: "02:14  signup  hello@acme.co  plan=pro",
        tone: "success",
        pauseBeforeMs: 2200,
      },
    ],
  },
  {
    kind: "story",
    text: "02:14 AM — someone who isn't me typed their email. Ship it.",
  },
];

/* ---------------------------------------------------------------------------
   Playback
--------------------------------------------------------------------------- */

const CHAR_BASE_MS = 16;
const CHAR_JITTER_MS = 24;
const FAST_FACTOR = 0.35;

type LineTone =
  | "story"
  | "command"
  | "output"
  | "success"
  | "comment"
  | "progress";

type TranscriptLine = {
  id: string;
  tone: LineTone;
  text: string;
  /** 0–100, only used by progress lines. */
  progress?: number;
  done?: boolean;
};

function buildFullTranscript(): TranscriptLine[] {
  const lines: TranscriptLine[] = [];

  SCRIPT.forEach((step, stepIndex) => {
    if (step.kind === "story") {
      lines.push({ id: `story-${stepIndex}`, tone: "story", text: step.text });
      return;
    }

    if (step.kind === "command") {
      lines.push({
        id: `command-${stepIndex}`,
        tone: "command",
        text: step.command,
      });
      step.outputs?.forEach((output, outputIndex) => {
        lines.push({
          id: `command-${stepIndex}-${outputIndex}`,
          tone: output.tone ?? "output",
          text: output.tone === "success" ? `✓ ${output.text}` : output.text,
        });
      });
      return;
    }

    lines.push({
      id: `progress-${stepIndex}`,
      tone: "progress",
      text: step.label,
      progress: 100,
      done: true,
    });
  });

  return lines;
}

const FULL_TRANSCRIPT = buildFullTranscript();

const toneClass: Record<LineTone, string> = {
  story: "text-green-200",
  command: "text-green-100",
  output: "text-green-400/80",
  success: "text-green-300",
  comment: "text-green-700",
  progress: "text-green-500/80",
};

export function TerminalStory() {
  const [lines, setLines] = useState<TranscriptLine[]>([]);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [fast, setFast] = useState(false);
  const [runId, setRunId] = useState(0);

  const windowRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const visibleRef = useRef(false);
  const fastRef = useRef(false);

  useEffect(() => {
    fastRef.current = fast;
  }, [fast]);

  // Follow the OS setting, and react if the user changes it mid-session.
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => setReducedMotion(query.matches);

    apply();
    query.addEventListener("change", apply);
    return () => query.removeEventListener("change", apply);
  }, []);

  // Only run while the terminal is on screen; playback waits on visibleRef.
  useEffect(() => {
    const node = windowRef.current;
    if (!node) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          visibleRef.current = entry.isIntersecting;
        }
      },
      { threshold: 0.25 },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (reducedMotion) return;

    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const sleep = (ms: number) =>
      new Promise<void>((resolve) => {
        timer = setTimeout(resolve, ms);
      });

    const pace = (ms: number) => ms * (fastRef.current ? FAST_FACTOR : 1);

    const waitUntilVisible = async () => {
      while (!cancelled && !visibleRef.current) {
        await sleep(140);
      }
      return !cancelled;
    };

    /** Pauses while the terminal is off screen, then waits `ms`. */
    const wait = async (ms: number) => {
      if (!(await waitUntilVisible())) return false;
      await sleep(pace(ms));
      return !cancelled;
    };

    const pushLine = (line: TranscriptLine) =>
      setLines((previous) => [...previous, line]);

    const run = async () => {
      setLines([]);
      if (!(await wait(400))) return;

      while (!cancelled) {
        for (const [stepIndex, step] of SCRIPT.entries()) {
          if (cancelled) return;

          if (step.kind === "story") {
            if (!(await wait(520))) return;
            pushLine({
              id: `${runId}-story-${stepIndex}`,
              tone: "story",
              text: step.text,
            });
            if (!(await wait(900))) return;
            continue;
          }

          if (step.kind === "progress") {
            const id = `${runId}-progress-${stepIndex}`;
            if (!(await wait(420))) return;
            pushLine({ id, tone: "progress", text: step.label, progress: 0 });

            for (let percent = 6; percent <= 100; percent += 4) {
              if (!(await wait(percent < 92 ? 60 : 140))) return;
              const value = Math.min(percent, 100);
              setLines((previous) =>
                previous.map((line) =>
                  line.id === id ? { ...line, progress: value } : line,
                ),
              );
            }

            setLines((previous) =>
              previous.map((line) =>
                line.id === id ? { ...line, done: true } : line,
              ),
            );
            if (!(await wait(400))) return;
            continue;
          }

          const id = `${runId}-command-${stepIndex}`;
          if (!(await wait(420))) return;
          pushLine({ id, tone: "command", text: "" });

          for (let charIndex = 1; charIndex <= step.command.length; charIndex++) {
            if (!(await waitUntilVisible())) return;
            await sleep(pace(CHAR_BASE_MS + Math.random() * CHAR_JITTER_MS));
            if (cancelled) return;

            const typed = step.command.slice(0, charIndex);
            setLines((previous) =>
              previous.map((line) =>
                line.id === id ? { ...line, text: typed } : line,
              ),
            );
          }

          if (!(await wait(240))) return;

          for (const [outputIndex, output] of (step.outputs ?? []).entries()) {
            if (!(await wait(output.pauseBeforeMs ?? 150))) return;
            pushLine({
              id: `${id}-output-${outputIndex}`,
              tone: output.tone ?? "output",
              text:
                output.tone === "success" ? `✓ ${output.text}` : output.text,
            });
          }

          if (!(await wait(700))) return;
        }

        // Let the finished transcript sit for a moment, then loop.
        if (!(await wait(2800))) return;
        setLines([]);
        if (!(await wait(700))) return;
      }
    };

    void run();

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [reducedMotion, runId]);

  const visibleLines = reducedMotion ? FULL_TRANSCRIPT : lines;

  // Keep the newest line in view without moving the page itself.
  useEffect(() => {
    const node = scrollRef.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [visibleLines, reducedMotion]);

  return (
    <div
      ref={windowRef}
      role="region"
      aria-label="Terminal animation: shipping Leadscout from idea to first signup"
      onClick={() => setFast((value) => !value)}
      className="terminal-frame relative overflow-hidden rounded-2xl border border-green-400/20 bg-[#020617] font-mono shadow-[0_0_70px_-18px_rgba(74,222,128,0.35)]"
    >
      {/* Title bar */}
      <div className="flex items-center gap-3 border-b border-green-400/15 bg-green-400/[0.04] px-4 py-2.5">
        <span aria-hidden="true" className="flex shrink-0 gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-red-400/70" />
          <span className="h-2.5 w-2.5 rounded-full bg-amber-300/70" />
          <span className="h-2.5 w-2.5 rounded-full bg-green-400/70" />
        </span>
        <p className="min-w-0 flex-1 truncate text-[0.7rem] tracking-wide text-green-500/80 sm:text-xs">
          owencodes@dev — zsh
        </p>
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            setFast((value) => !value);
          }}
          aria-pressed={fast}
          aria-label={
            fast ? "Playback speed: 2x. Switch to normal speed" : "Playback speed: normal. Switch to 2x"
          }
          className="shrink-0 rounded-full border border-green-400/20 px-2.5 py-1 text-[0.65rem] tracking-wider text-green-400/80 transition hover:border-green-400/50 hover:text-green-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-400"
        >
          {fast ? "2×" : "1×"}
        </button>
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            setRunId((value) => value + 1);
          }}
          className="shrink-0 rounded-full border border-green-400/20 px-2.5 py-1 text-[0.65rem] tracking-wider text-green-400/80 transition hover:border-green-400/50 hover:text-green-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-400"
        >
          replay ↻
        </button>
      </div>

      {/* Transcript */}
      <div
        ref={scrollRef}
        className="terminal-scroll h-[320px] overflow-y-auto overflow-x-hidden px-4 py-4 text-[0.72rem] leading-6 sm:h-[380px] sm:px-5 sm:text-[0.8rem] lg:h-[400px]"
      >
        <div className="space-y-1 [overflow-wrap:anywhere]">
          {visibleLines.map((line) => (
            <div key={line.id} className={toneClass[line.tone]}>
              {line.tone === "command" ? (
                <>
                  <span className="text-green-400">{PROMPT}</span>{" "}
                  <span className="text-green-100">{line.text}</span>
                </>
              ) : line.tone === "progress" ? (
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span>{line.text}</span>
                  <span
                    aria-hidden="true"
                    className="relative h-1.5 w-24 overflow-hidden rounded-full bg-green-400/15 sm:w-32"
                  >
                    <span
                      className="absolute inset-y-0 left-0 rounded-full bg-green-400 transition-[width] duration-150 ease-out"
                      style={{ width: `${line.progress ?? 0}%` }}
                    />
                  </span>
                  <span className="tabular-nums text-green-300">
                    {line.progress ?? 0}%
                  </span>
                  {line.done ? (
                    <span className="text-green-500/70">done</span>
                  ) : null}
                </div>
              ) : (
                <>
                  {line.tone === "story" ? (
                    <span className="text-green-700"># </span>
                  ) : null}
                  <span className={line.tone === "story" ? "font-semibold" : ""}>
                    {line.text}
                  </span>
                </>
              )}
            </div>
          ))}
          <div aria-hidden="true" className="flex items-center">
            <span className="terminal-cursor" />
          </div>
        </div>
      </div>

      <div
        aria-hidden="true"
        className="terminal-scanlines pointer-events-none absolute inset-0"
      />

      <p className="border-t border-green-400/10 bg-green-400/[0.03] px-4 py-1.5 text-[0.62rem] tracking-wider text-green-600 sm:text-[0.68rem]">
        click the window to toggle 2× playback
      </p>
    </div>
  );
}

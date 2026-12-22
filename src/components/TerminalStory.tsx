"use client";

import { useEffect, useMemo, useRef, useState } from "react";

/* ---------------------------------------------------------------------------
   Story data.

   The story is built from the stack the visitor picks: PROFILES holds one
   pipeline per stack (options → scaffold → install → database → test → build
   → deploy), and buildScript() stitches the shared parts (brief, repo, push)
   around it.

   - story:    a bold narration line printed between commands
   - choice:   an installer prompt plus the option picked for the project
   - command:  a shell command that gets typed, plus the output lines it prints
   - progress: an animated progress bar with a label
--------------------------------------------------------------------------- */

type OutputTone = "output" | "success" | "comment";

type OutputLine = {
  text: string;
  tone?: OutputTone;
  /** Extra beat before this line prints, for suspense. */
  pauseBeforeMs?: number;
};

type Choice = {
  question: string;
  answer: string;
};

type StoryStep =
  | { kind: "story"; text: string }
  | {
      kind: "command";
      command: string;
      choices?: Choice[];
      outputs?: OutputLine[];
    }
  | { kind: "progress"; label: string; note?: string };

/** One command plus the narration that sets it up. */
type Beat = {
  story?: string;
  command: string;
  choices?: Choice[];
  outputs?: OutputLine[];
  /** Prints a progress bar after this command, e.g. a production build. */
  progress?: string;
  note?: string;
};

type Profile = {
  /** Read out by `cat project-specs.md`, so keep it terse. */
  brief: string;
  scaffold: Beat;
  install: Beat;
  database?: Beat[];
  test: Beat;
  build: Beat;
  /** Stacks with an agent layer also run the artisan sync. */
  agent?: boolean;
  deploy: Beat[];
  closer: string;
};

const PROMPT = "~/client-project %";
const REPO = "git@github.com:client-project/app.git";

const STACK_ORDER = [
  "laravel",
  "next",
  "react",
  "vue",
  "ai",
  "shopify",
] as const;

type StackKey = (typeof STACK_ORDER)[number];

const STACK_LABELS: Record<StackKey, string> = {
  laravel: "Laravel",
  next: "Next",
  react: "React",
  vue: "Vue",
  ai: "AI agents",
  shopify: "Shopify",
};

const PROFILES: Record<StackKey, Profile> = {
  laravel: {
    brief: "laravel saas · inertia + react · postgres · stripe",
    scaffold: {
      story:
        "Laravel for the SaaS. The installer asks the questions — I answer them for a real product.",
      command: "laravel new client-project",
      choices: [
        { question: "Starter kit", answer: "Inertia + React (TypeScript)" },
        { question: "Authentication", answer: "Laravel Breeze + teams" },
        { question: "Database", answer: "PostgreSQL 16" },
        { question: "Payments", answer: "Stripe via Laravel Cashier" },
        { question: "Queue / jobs", answer: "Redis + Horizon" },
        { question: "Testing", answer: "Pest" },
      ],
      outputs: [
        {
          text: "# Inertia · React · TypeScript · Tailwind v4",
          tone: "comment",
        },
        { text: "client-project scaffolded · artisan ready", tone: "success" },
      ],
    },
    install: {
      story: "Then the dependencies, pinned and reproducible.",
      command: "composer install && npm install",
      outputs: [
        {
          text: "Installing inertiajs/inertia-laravel, cashier, horizon, sanctum...",
          tone: "output",
        },
        {
          text: "146 composer packages · 318 npm packages installed",
          tone: "output",
        },
        { text: "OK", tone: "success" },
      ],
    },
    database: [
      {
        story: "Then the data needs somewhere real to live.",
        command: "php artisan migrate --seed",
        outputs: [
          { text: "INFO  Running migrations...", tone: "output" },
          { text: "  users  teams  leads  companies  subscriptions", tone: "output" },
          { text: "INFO  Seeded 12 demo workspaces", tone: "output" },
          { text: "PostgreSQL 16 · 5 tables live", tone: "success" },
        ],
      },
      {
        command: "psql \"$DATABASE_URL\" -c '\\dt'",
        outputs: [
          { text: " public | companies     | table | postgres", tone: "output" },
          { text: " public | subscriptions | table | postgres", tone: "output" },
          { text: " public | users         | table | postgres", tone: "output" },
          { text: "connected as client_project", tone: "comment" },
        ],
      },
    ],
    test: {
      story: "Now the boring part — the part that has to stay boring.",
      command: "php artisan test",
      outputs: [
        { text: "PASS  Tests\\Feature\\SignupTest", tone: "output" },
        { text: "PASS  Tests\\Feature\\BillingTest", tone: "output" },
        { text: "PASS  Tests\\Feature\\LeadScoringTest", tone: "output" },
        { text: "98 passed (241 assertions) · 2.14s", tone: "success" },
      ],
    },
    build: {
      command: "npm run build",
      outputs: [{ text: "TypeScript check passed · 0 errors", tone: "output" }],
      progress: "Building Inertia production bundle",
      note: "Laravel · Inertia · React",
    },
    agent: true,
    deploy: [
      {
        story: "Green tests, green build. Give it a home that restarts itself.",
        command: "docker compose up -d",
        outputs: [
          {
            text: "app  web  nginx  postgres  redis  horizon  worker",
            tone: "output",
          },
          { text: "7 containers running · all healthy", tone: "success" },
        ],
      },
      {
        command: "docker compose logs --tail=20 api",
        outputs: [
          { text: "api     | ready on :8000", tone: "output" },
          { text: "horizon | processing default queue", tone: "output" },
          { text: "web     | ready on :3000", tone: "output" },
          { text: "no errors in the last 20 lines", tone: "success" },
        ],
      },
      {
        command: "docker compose exec nginx nginx -s reload",
        outputs: [
          {
            text: "# config tested, workers reloaded, zero downtime",
            tone: "comment",
          },
          { text: "client-project.app is live", tone: "success" },
        ],
      },
    ],
    closer: "No SSH hop, no tailing logs at 2am. Their product is live.",
  },

  next: {
    brief: "next saas · typescript · drizzle · postgres · stripe",
    scaffold: {
      story:
        "Next for the app — TypeScript, App Router, no decisions left open.",
      command:
        "pnpm create next-app@latest client-project --ts --tailwind --app --eslint --src-dir --turbopack",
      choices: [
        { question: "Router", answer: "App Router" },
        { question: "Styling", answer: "Tailwind CSS v4" },
        { question: "UI kit", answer: "shadcn/ui" },
        { question: "Auth", answer: "Auth.js (NextAuth v5)" },
        { question: "Database", answer: "PostgreSQL + Drizzle ORM" },
        { question: "Payments", answer: "Stripe" },
        { question: "Testing", answer: "Vitest + Playwright" },
      ],
      outputs: [
        { text: "# App Router · TypeScript · Tailwind · ESLint", tone: "comment" },
        { text: "client-project/ scaffolded · 0 warnings", tone: "success" },
      ],
    },
    install: {
      story: "Dependencies in, lockfile committed.",
      command:
        "pnpm install && pnpm add drizzle-orm postgres next-auth stripe",
      outputs: [
        { text: "added 318 packages in 6.2s", tone: "output" },
        { text: "0 vulnerabilities", tone: "success" },
      ],
    },
    database: [
      {
        story: "Then the data layer, checked against the real database.",
        command: "pnpm drizzle-kit push",
        outputs: [
          { text: "Reading schema from src/db/schema.ts", tone: "output" },
          { text: "account · session · subscription tables applied", tone: "output" },
          { text: "PostgreSQL 16 · schema in sync", tone: "success" },
        ],
      },
      {
        command: "psql \"$DATABASE_URL\" -c '\\dt'",
        outputs: [
          { text: " public | accounts      | table | postgres", tone: "output" },
          { text: " public | sessions      | table | postgres", tone: "output" },
          { text: "connected as client_project", tone: "comment" },
        ],
      },
    ],
    test: {
      story: "Now the boring part — the part that has to stay boring.",
      command: "pnpm test",
      outputs: [
        { text: "PASS  src/app/(marketing)/page.test.tsx", tone: "output" },
        { text: "PASS  src/lib/auth/session.test.ts", tone: "output" },
        { text: "42 passed (67 assertions) · 1.81s", tone: "success" },
      ],
    },
    build: {
      command: "pnpm run build",
      outputs: [{ text: "TypeScript check passed · 0 errors", tone: "output" }],
      progress: "Building production bundle",
      note: "Next · TypeScript",
    },
    agent: true,
    deploy: [
      {
        story: "Green tests, green build. Give it a home that restarts itself.",
        command: "docker compose up -d",
        outputs: [
          { text: "web  nginx  postgres  redis", tone: "output" },
          { text: "4 containers running · all healthy", tone: "success" },
        ],
      },
      {
        command: "docker compose logs --tail=20 web",
        outputs: [
          { text: "web  | ready on :3000", tone: "output" },
          { text: "no errors in the last 20 lines", tone: "success" },
        ],
      },
      {
        command: "docker compose exec nginx nginx -s reload",
        outputs: [
          { text: "# config tested, zero downtime release", tone: "comment" },
          { text: "client-project.app is live", tone: "success" },
        ],
      },
    ],
    closer: "Their repo, their containers, their name on the domain.",
  },

  react: {
    brief: "react spa · typescript · vite · tanstack",
    scaffold: {
      story:
        "They asked for React, so it is plain React — no framework tax. Vite and the router are picked up front.",
      command: "npm create vite@latest client-project -- --template react-ts",
      choices: [
        { question: "Build tool", answer: "Vite" },
        { question: "Language", answer: "TypeScript" },
        { question: "Router", answer: "TanStack Router" },
        { question: "Data fetching", answer: "TanStack Query" },
        { question: "Styling", answer: "Tailwind CSS v4" },
        { question: "Testing", answer: "Vitest + Testing Library" },
      ],
      outputs: [
        { text: "# Vite · React · TypeScript", tone: "comment" },
        { text: "client-project/ ready in 1.2s", tone: "success" },
      ],
    },
    install: {
      story: "Dependencies in, lockfile committed.",
      command:
        "npm install && npm install @tanstack/react-router @tanstack/react-query tailwindcss @tailwindcss/vite",
      outputs: [
        { text: "added 232 packages in 5.1s", tone: "output" },
        { text: "0 vulnerabilities", tone: "success" },
      ],
    },
    test: {
      story: "Now the boring part — the part that has to stay boring.",
      command: "npm run test -- --run",
      outputs: [
        { text: "✓ src/components/App.test.tsx (6)", tone: "output" },
        { text: "Tests  24 passed (24) · 1.12s", tone: "success" },
      ],
    },
    build: {
      command: "npm run build",
      outputs: [
        { text: "dist/index.html  0.62 kB", tone: "output" },
        { text: "dist/assets/index-8f2c.js  148.20 kB", tone: "output" },
      ],
      progress: "Building production bundle",
      note: "React · TypeScript",
    },
    deploy: [
      {
        story: "Green tests, green build. Give it a home that restarts itself.",
        command: "docker compose up -d",
        outputs: [
          { text: "web  nginx", tone: "output" },
          { text: "2 containers running · all healthy", tone: "success" },
        ],
      },
      {
        command: "docker compose logs --tail=20 nginx",
        outputs: [
          { text: "nginx | serving /usr/share/nginx/html", tone: "output" },
          { text: "no 404s, no 502s", tone: "success" },
        ],
      },
      {
        command: "docker compose exec nginx nginx -s reload",
        outputs: [
          { text: "# config tested, zero downtime release", tone: "comment" },
          { text: "client-project.app is live", tone: "success" },
        ],
      },
    ],
    closer: "Fast build, fast site. Nothing in there the client can't maintain.",
  },

  vue: {
    brief: "vue spa · typescript · vite · pinia",
    scaffold: {
      story:
        "Vue day for the Vue client. Same build, same discipline — create-vue asks the setup questions.",
      command: "npm create vue@latest client-project",
      choices: [
        { question: "Language", answer: "TypeScript" },
        { question: "Router", answer: "Vue Router 4" },
        { question: "State", answer: "Pinia" },
        { question: "Testing", answer: "Vitest + Vue Test Utils" },
        { question: "Linting", answer: "ESLint + Prettier" },
        { question: "Styling", answer: "Tailwind CSS v4" },
      ],
      outputs: [
        {
          text: "# Vue 3 · TypeScript · Vue Router · Pinia · Vitest",
          tone: "comment",
        },
        { text: "client-project/ ready in 1.1s", tone: "success" },
      ],
    },
    install: {
      story: "Dependencies in, lockfile committed.",
      command: "npm install",
      outputs: [
        { text: "added 189 packages in 4.1s", tone: "output" },
        { text: "0 vulnerabilities", tone: "success" },
      ],
    },
    test: {
      story: "Now the boring part — the part that has to stay boring.",
      command: "npm run test -- --run",
      outputs: [
        { text: "✓ src/views/Home.spec.ts (4)", tone: "output" },
        { text: "Tests  18 passed (18) · 0.94s", tone: "success" },
      ],
    },
    build: {
      command: "npm run build",
      outputs: [
        { text: "dist/index.html  0.48 kB", tone: "output" },
        { text: "dist/assets/index-91bd.js  96.14 kB", tone: "output" },
      ],
      progress: "Building production bundle",
      note: "Vue · TypeScript",
    },
    deploy: [
      {
        story: "Green tests, green build. Give it a home that restarts itself.",
        command: "docker compose up -d",
        outputs: [
          { text: "web  nginx", tone: "output" },
          { text: "2 containers running · all healthy", tone: "success" },
        ],
      },
      {
        command: "docker compose logs --tail=20 nginx",
        outputs: [
          { text: "nginx | serving /usr/share/nginx/html", tone: "output" },
          { text: "no 404s, no 502s", tone: "success" },
        ],
      },
      {
        command: "docker compose exec nginx nginx -s reload",
        outputs: [
          { text: "# config tested, zero downtime release", tone: "comment" },
          { text: "client-project.app is live", tone: "success" },
        ],
      },
    ],
    closer: "Reactive where it helps, static where it doesn't.",
  },

  ai: {
    brief: "ai agents · python · crewai · openai",
    scaffold: {
      story:
        "The project specs say AI, so the agent stack is picked before any code is written.",
      command: "uv init client-project-agents --python 3.12",
      choices: [
        { question: "Orchestration", answer: "CrewAI" },
        { question: "Model provider", answer: "OpenAI (GPT-4o)" },
        { question: "Vector store", answer: "pgvector on Postgres" },
        { question: "Tools", answer: "Serper search + HTTP" },
        { question: "API layer", answer: "FastAPI" },
        { question: "Observability", answer: "Langfuse" },
        { question: "Scheduling", answer: "Redis queue + scheduler" },
      ],
      outputs: [
        {
          text: "# CrewAI crew: researcher → analyst → scorer",
          tone: "comment",
        },
        { text: "project initialized · 240 companies queued", tone: "success" },
      ],
    },
    install: {
      story: "Pinned Python dependencies, no surprise upgrades.",
      command: "uv add crewai crewai-tools openai fastapi pgvector langfuse",
      outputs: [
        { text: "Resolving dependencies...", tone: "output" },
        { text: "42 packages installed", tone: "success" },
      ],
    },
    test: {
      story: "Agents get tests too — cheap ones before the expensive ones.",
      command: "uv run pytest -q",
      outputs: [
        { text: ".........", tone: "output" },
        { text: "9 passed in 3.42s", tone: "success" },
      ],
    },
    build: {
      command: "docker compose build worker",
      outputs: [{ text: "image client-project-worker:latest built", tone: "output" }],
      progress: "Building agent image",
      note: "Python · CrewAI · FastAPI",
    },
    deploy: [
      {
        story: "Then it runs on a schedule instead of on my laptop.",
        command: "docker compose up -d",
        outputs: [
          { text: "worker  scheduler  api  redis  postgres", tone: "output" },
          { text: "5 containers running · all healthy", tone: "success" },
        ],
      },
      {
        command: "docker compose logs --tail=20 worker",
        outputs: [
          { text: "worker | crew kickoff · 240 leads", tone: "output" },
          { text: "worker | queue empty · 0 errors", tone: "success" },
        ],
      },
    ],
    closer: "The agent works nights. Nobody has to babysit it.",
  },

  shopify: {
    brief: "shopify · liquid · online store 2.0",
    scaffold: {
      story:
        "Shopify and Liquid — the theme is scaffolded against the store, with the storefront options chosen first.",
      command: "shopify theme init client-project",
      choices: [
        { question: "Storefront", answer: "Online Store 2.0 theme" },
        { question: "Base theme", answer: "Dawn (customised)" },
        { question: "Templating", answer: "Liquid + JSON sections" },
        { question: "Styling", answer: "Tailwind CSS" },
        { question: "Custom features", answer: "Storefront API + app proxy" },
        { question: "Checks", answer: "Theme Check + Lighthouse" },
      ],
      outputs: [
        {
          text: "# Liquid · sections · snippets · JSON templates",
          tone: "comment",
        },
        { text: "theme pulled · dev preview ready", tone: "success" },
      ],
    },
    install: {
      story: "Tooling in, so previews and deploys are one command.",
      command: "pnpm install",
      outputs: [
        { text: "added 96 packages in 3.1s", tone: "output" },
        { text: "0 vulnerabilities", tone: "success" },
      ],
    },
    test: {
      story: "Theme Check before anything touches the live store.",
      command: "shopify theme check",
      outputs: [
        { text: "✓ 214 files checked", tone: "output" },
        { text: "0 errors · 0 warnings", tone: "success" },
      ],
    },
    build: {
      command: "pnpm run build",
      outputs: [{ text: "assets compiled · liquid linted", tone: "output" }],
      progress: "Building theme assets",
      note: "Liquid · Shopify",
    },
    deploy: [
      {
        story: "Green checks, so the theme goes to the store.",
        command: "shopify theme push --store client-project",
        outputs: [
          { text: "uploading 214 files...", tone: "output" },
          { text: "preview link returned · live store untouched", tone: "success" },
        ],
      },
    ],
    closer: "Preview link in their inbox the same afternoon.",
  },
};

/* ---------------------------------------------------------------------------
   Script assembly
--------------------------------------------------------------------------- */

function beatSteps(beat?: Beat): StoryStep[] {
  if (!beat) return [];

  const steps: StoryStep[] = [];

  if (beat.story) steps.push({ kind: "story", text: beat.story });
  steps.push({
    kind: "command",
    command: beat.command,
    choices: beat.choices,
    outputs: beat.outputs,
  });
  if (beat.progress) {
    steps.push({ kind: "progress", label: beat.progress, note: beat.note });
  }

  return steps;
}

function beatsOf(beats: Beat[] = []): StoryStep[] {
  return beats.flatMap(beatSteps);
}

function buildScript(stack: StackKey): StoryStep[] {
  const profile = PROFILES[stack];

  const header: StoryStep[] = [
    {
      kind: "story",
      text: "New client, new project specs. Not a demo — their product, my name on the invoice.",
    },
    {
      kind: "story",
      text: "Client booked a discovery call. Read-over done and a contract signed before any development started.",
    },
    {
      kind: "story",
      text: "Then a demo, so they can see it before we build it — if they like what they see we ship, if not we revise and refine until they do.",
    },
    {
      kind: "story",
      text: "First the repo, so nothing gets built in a random folder on my PC.",
    },
    {
      kind: "command",
      command: "cat project-specs.md",
      outputs: [
        { text: "# client-project", tone: "comment" },
        { text: `repo:  ${REPO}` },
        { text: `wants: ${profile.brief}` },
      ],
    },
    {
      kind: "command",
      command: 'git add . && git commit -m "initial commit"',
      outputs: [
        { text: "2 files changed, 148 insertions(+)", tone: "output" },
        { text: "create mode 100644 project-specs.md", tone: "output" },
        { text: "initial commit · master", tone: "success" },
      ],
    },
    {
      kind: "command",
      command: `git remote add origin ${REPO} && git branch -M master`,
      outputs: [
        { text: "origin → client-project/app (private)", tone: "output" },
        {
          text: "master tracks origin/master · nothing pushed yet",
          tone: "success",
        },
      ],
    },
  ];

  const agent: StoryStep[] = profile.agent
    ? [
        {
          kind: "story",
          text: "The agent layer: a crew that reads, a sync that writes.",
        },
        {
          kind: "command",
          command: "php artisan agent:sync --provider=openai",
          outputs: [
            {
              text: "provider=openai · syncing scores into Postgres",
              tone: "output",
            },
            { text: "1,180 contacts updated · queue empty", tone: "success" },
          ],
        },
      ]
    : [];

  return [
    ...header,
    ...beatSteps(profile.scaffold),
    ...beatSteps(profile.install),
    ...beatsOf(profile.database),
    ...beatSteps(profile.test),
    ...agent,
    ...beatSteps(profile.build),
    {
      kind: "story",
      text: "Green tests, green build. Connect it to the repo and ship.",
    },
    {
      kind: "command",
      command: `git add -A && git commit -m "feat: ${STACK_LABELS[
        stack
      ].toLowerCase()} scaffold" && git push -u origin master`,
      outputs: [
        { text: "master → origin/master", tone: "output" },
        {
          text: "pushed to the client's private repo — they can watch it happen",
          tone: "success",
        },
      ],
    },
    ...beatsOf(profile.deploy),
    { kind: "story", text: profile.closer },
  ];
}

/* ---------------------------------------------------------------------------
   Playback
--------------------------------------------------------------------------- */

const CHAR_BASE_MS = 11;
const CHAR_JITTER_MS = 14;
const FAST_FACTOR = 0.35;

type LineTone =
  | "story"
  | "command"
  | "prompt"
  | "output"
  | "success"
  | "comment"
  | "progress";

type TranscriptLine = {
  id: string;
  tone: LineTone;
  text: string;
  /** Selected answer, only used by prompt lines. */
  answer?: string;
  /** 0–100, only used by progress lines. */
  progress?: number;
  done?: boolean;
};

function buildFullTranscript(script: StoryStep[]): TranscriptLine[] {
  const lines: TranscriptLine[] = [];

  script.forEach((step, stepIndex) => {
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
      step.choices?.forEach((choice, choiceIndex) => {
        lines.push({
          id: `command-${stepIndex}-prompt-${choiceIndex}`,
          tone: "prompt",
          text: choice.question,
          answer: choice.answer,
        });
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

const toneClass: Record<LineTone, string> = {
  story: "text-green-200",
  command: "text-green-100",
  prompt: "text-green-300",
  output: "text-green-400/80",
  success: "text-green-300",
  comment: "text-green-600",
  progress: "text-green-500/80",
};

export function TerminalStory() {
  const [stack, setStack] = useState<StackKey>("laravel");
  const [lines, setLines] = useState<TranscriptLine[]>([]);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [fast, setFast] = useState(false);
  const [runId, setRunId] = useState(0);

  const windowRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const visibleRef = useRef(false);
  const fastRef = useRef(false);

  const script = useMemo(() => buildScript(stack), [stack]);
  const fullTranscript = useMemo(() => buildFullTranscript(script), [script]);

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
        await sleep(120);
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
      if (!(await wait(300))) return;

      while (!cancelled) {
        for (const [stepIndex, step] of script.entries()) {
          if (cancelled) return;

          if (step.kind === "story") {
            if (!(await wait(340))) return;
            pushLine({
              id: `${runId}-story-${stepIndex}`,
              tone: "story",
              text: step.text,
            });
            if (!(await wait(820))) return;
            continue;
          }

          if (step.kind === "progress") {
            const id = `${runId}-progress-${stepIndex}`;
            if (!(await wait(320))) return;
            pushLine({ id, tone: "progress", text: step.label, progress: 0 });

            for (let percent = 8; percent <= 100; percent += 6) {
              if (!(await wait(percent < 92 ? 45 : 90))) return;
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
            if (!(await wait(300))) return;
            continue;
          }

          const id = `${runId}-command-${stepIndex}`;
          if (!(await wait(520))) return;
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

          if (!(await wait(280))) return;

          // Installer prompts: one question at a time, each with the picked option.
          for (const [choiceIndex, choice] of (step.choices ?? []).entries()) {
            if (!(await wait(choiceIndex === 0 ? 320 : 240))) return;
            pushLine({
              id: `${id}-prompt-${choiceIndex}`,
              tone: "prompt",
              text: choice.question,
              answer: choice.answer,
            });
          }

          for (const [outputIndex, output] of (step.outputs ?? []).entries()) {
            if (!(await wait(output.pauseBeforeMs ?? 110))) return;
            pushLine({
              id: `${id}-output-${outputIndex}`,
              tone: output.tone ?? "output",
              text:
                output.tone === "success" ? `✓ ${output.text}` : output.text,
            });
          }

          // Breathing room between one command and the next.
          if (!(await wait(1150))) return;
        }

        // Let the finished transcript sit for a moment, then loop.
        if (!(await wait(2400))) return;
        setLines([]);
        if (!(await wait(500))) return;
      }
    };

    void run();

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [script, reducedMotion, runId]);

  const visibleLines = reducedMotion ? fullTranscript : lines;

  // Keep the newest line in view without moving the page itself.
  useEffect(() => {
    const node = scrollRef.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [visibleLines, reducedMotion]);

  return (
    <div>
      {/* Stack picker: the visitor's answer drives the whole script. */}
      <div
        role="group"
        aria-label="Choose a stack to run in the terminal"
        className="mb-3 flex flex-wrap items-center gap-2"
      >
        <span className="theme-muted mr-1 font-mono text-[0.66rem] uppercase tracking-[0.18em]">
          What are we building?
        </span>
        {STACK_ORDER.map((key) => {
          const isActive = key === stack;
          return (
            <button
              key={key}
              type="button"
              aria-pressed={isActive}
              onClick={() => {
                setStack(key);
                setRunId((value) => value + 1);
              }}
              className={`rounded-full border px-3 py-1.5 text-xs font-medium transition duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-400 ${
                isActive
                  ? "skills-filter-active border-teal-300/60 bg-teal-300/15 shadow-[0_0_22px_rgba(45,212,191,0.12)]"
                  : "theme-pill hover:-translate-y-0.5"
              }`}
            >
              {STACK_LABELS[key]}
            </button>
          );
        })}
      </div>

      <div
        ref={windowRef}
        role="region"
        aria-label={`Terminal animation: setting up a ${STACK_LABELS[stack]} client project from first commit to deploy`}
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
            owencodes@dev — {stack}
          </p>
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              setFast((value) => !value);
            }}
            aria-pressed={fast}
            aria-label={
              fast
                ? "Playback speed: 2x. Switch to normal speed"
                : "Playback speed: normal. Switch to 2x"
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
                ) : line.tone === "prompt" ? (
                  <>
                    <span className="text-green-600">? </span>
                    <span className="text-green-200">{line.text}</span>
                    <span className="text-green-600"> › </span>
                    <span className="text-green-100">{line.answer}</span>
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
                      <span className="text-green-600"># </span>
                    ) : null}
                    <span
                      className={line.tone === "story" ? "font-semibold" : ""}
                    >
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
    </div>
  );
}

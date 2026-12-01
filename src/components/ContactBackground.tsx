"use client";

import { useEffect, useState } from "react";
import Particles, { initParticlesEngine } from "@tsparticles/react";
import { loadSlim } from "@tsparticles/slim";
import type { ISourceOptions } from "@tsparticles/engine";
import { useTheme } from "@/lib/useTheme";

const DARK_SQUARE_COLORS = ["#2dd4bf", "#14b8a6", "#5eead4", "#0d9488"];
// Deeper teals so the particles stay visible against the light background
// instead of blending into the cream/mint gradient.
const LIGHT_SQUARE_COLORS = ["#0f766e", "#115e59", "#0d9488", "#134e4a"];
const DARK_LINK_COLOR = "#2dd4bf";
const LIGHT_LINK_COLOR = "#0f766e";

export function ContactBackground() {
  const [ready, setReady] = useState(false);
  const theme = useTheme();

  useEffect(() => {
    initParticlesEngine(async (engine) => {
      await loadSlim(engine);
    }).then(() => setReady(true));
  }, []);

  const squareColors = theme === "light" ? LIGHT_SQUARE_COLORS : DARK_SQUARE_COLORS;
  const linkColor = theme === "light" ? LIGHT_LINK_COLOR : DARK_LINK_COLOR;

  const options: ISourceOptions = {
    fullScreen: { enable: false },
    background: { color: { value: "transparent" } },
    fpsLimit: 60,
    detectRetina: true,
    particles: {
      // Mirrors the default particles.js demo configuration: a drifting web of
      // small circles that link to each other and to the cursor on hover.
      number: {
        value: 80,
        density: { enable: true, width: 1920, height: 1080 },
      },
      shape: { type: "circle" },
      color: {
        value: squareColors,
      },
      opacity: {
        value: 0.5,
      },
      size: {
        value: { min: 1, max: 5 },
      },
      links: {
        enable: true,
        distance: 150,
        color: linkColor,
        opacity: 0.4,
        width: 1,
      },
      move: {
        enable: true,
        speed: 1,
        direction: "none",
        random: false,
        straight: false,
        outModes: { default: "out" },
      },
    },
    interactivity: {
      // The page listens on the window because the background layer is
      // pointer-events-none and sits behind the contact form.
      detectsOn: "window",
      events: {
        onHover: { enable: true, mode: "grab" },
        onClick: { enable: true, mode: "push" },
      },
      modes: {
        grab: {
          distance: 140,
          links: { opacity: 1 },
        },
        push: {
          quantity: 4,
        },
      },
    },
  };

  return (
    <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
      <div
        aria-hidden="true"
        className="absolute inset-0"
        style={{
          backgroundImage:
            "linear-gradient(to right, rgba(45,212,191,0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(45,212,191,0.08) 1px, transparent 1px)",
          backgroundSize: "64px 64px",
          maskImage:
            "radial-gradient(ellipse at center, rgba(0,0,0,1) 0%, rgba(0,0,0,0.85) 55%, rgba(0,0,0,0.3) 100%)",
          WebkitMaskImage:
            "radial-gradient(ellipse at center, rgba(0,0,0,1) 0%, rgba(0,0,0,0.85) 55%, rgba(0,0,0,0.3) 100%)",
        }}
      />

      {ready && (
        <Particles
          key={theme}
          id="contact-particles"
          options={options}
          className="absolute inset-0"
        />
      )}
    </div>
  );
}

const defaultColors = require("tailwindcss/colors");

// Every colour comes from src/tokens.css, so the whole admin is themed in one place.
const token = (name) => `rgb(var(--${name}) / <alpha-value>)`;
const scale = (name, steps) => Object.fromEntries(steps.map((step) => [step, token(`${name}-${step}`)]));
const gray = scale("gray", [50, 100, 200, 300, 400, 500, 600, 700, 800, 900]);

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{html,js,jsx,ts,tsx}"],
  theme: {
    // Drafted corners: nearly square. Pills stay for switches, avatars and counters.
    borderRadius: { none: "0", sm: "2px", DEFAULT: "2px", md: "2px", lg: "3px", xl: "3px", "2xl": "4px", "3xl": "4px", full: "9999px" },
    extend: {
      fontFamily: { sans: ["var(--font-body)"], display: ["var(--font-display)"] },
      colors: {
        gray,
        rose: { ...defaultColors.rose, ...scale("rose", [50, 100, 200, 300, 400, 500, 600]) },
        // One step darker than stock so small text on white and on its own tint stays readable.
        emerald: { ...defaultColors.emerald, 500: "#059669", 600: "#047857" },
        amber: { ...defaultColors.amber, 500: "#c26a05", 600: "#a34c06" },
        blue: { ...defaultColors.blue, 50: "#edf3fb", 400: "#5b8bc9", 500: "#2a67b4", 600: "#1d4f91" },
        // Indigo was a stock second accent; it now reads as the same blue ink.
        indigo: { ...defaultColors.indigo, 50: "#edf3fb", 400: "#5b8bc9", 500: "#2a67b4", 600: "#1d4f91" },
        ink: token("ink"),
        chrome: { DEFAULT: token("chrome"), deep: token("chrome-deep") },
      },
      // Lines do the separating here instead of shadows, so the two faintest steps are drawn one step stronger.
      borderColor: { gray: { 50: gray[100], 100: gray[200], 200: gray[200] } },
      keyframes: {
        "fade-in": {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" },
        },
        // Post-login transition: an opaque panel slides fully up to cover the
        // screen before navigate() fires, so the hand-off to the dashboard
        // happens while the viewport is solid-covered — no ghosted form
        // showing through underneath, no hard cut the eye catches mid-motion.
        "slide-cover": {
          "0%": { transform: "translateY(100%)" },
          "100%": { transform: "translateY(0%)" },
        },
        "welcome-content-in": {
          "0%": { opacity: "0", transform: "translateY(12px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        "welcome-zoom": {
          "0%": { transform: "scale(1)" },
          "100%": { transform: "scale(1.08)" },
        },
        // Staggered entrance for form fields — each one fades + rises in
        // slightly after the last (via animation-delay inline style), which
        // reads as considered/premium instead of the whole card popping in
        // as one flat block.
        "rise-in": {
          "0%": { opacity: "0", transform: "translateY(10px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        shake: {
          "0%, 100%": { transform: "translateX(0)" },
          "20%": { transform: "translateX(-6px)" },
          "40%": { transform: "translateX(5px)" },
          "60%": { transform: "translateX(-3px)" },
          "80%": { transform: "translateX(2px)" },
        },
        "modal-in": {
          "0%": { opacity: "0", transform: "scale(0.95) translateY(8px)" },
          "100%": { opacity: "1", transform: "scale(1) translateY(0)" },
        },
      },
      animation: {
        "fade-in": "fade-in 300ms ease-out",
        "slide-cover": "slide-cover 650ms cubic-bezier(0.22, 1, 0.36, 1) forwards",
        "welcome-content-in": "welcome-content-in 500ms ease-out 450ms forwards",
        "welcome-zoom": "welcome-zoom 1800ms ease-out forwards",
        "rise-in": "rise-in 500ms cubic-bezier(0.16, 1, 0.3, 1) both",
        shake: "shake 450ms cubic-bezier(0.36, 0.07, 0.19, 0.97)",
        "modal-in": "modal-in 220ms cubic-bezier(0.16, 1, 0.3, 1) both",
      },
    },
  },
  plugins: [],
};

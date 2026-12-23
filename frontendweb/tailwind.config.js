/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{html,js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          DEFAULT: '#e2001a',
          light: '#ff2d3f',
          dark: '#b3000f',
        },
        ink: {
          DEFAULT: '#0b1220',
          light: '#141d33',
          lighter: '#1c2742',
        },
      },
      fontFamily: {
        sans: ['"Noto Sans Thai"', 'system-ui', '"Segoe UI"', 'sans-serif'],
      },
      boxShadow: {
        card: '0 4px 20px -4px rgba(11, 18, 32, 0.12)',
      },
      // Enter/exit animations for Radix dialogs (driven by data-[state=open|closed]).
      // Radix keeps the element mounted until the exit animation ends.
      keyframes: {
        'fade-in': { from: { opacity: '0' }, to: { opacity: '1' } },
        'fade-out': { from: { opacity: '1' }, to: { opacity: '0' } },
        'slide-in-right': { from: { transform: 'translateX(100%)' }, to: { transform: 'translateX(0)' } },
        'slide-out-right': { from: { transform: 'translateX(0)' }, to: { transform: 'translateX(100%)' } },
        // Route change (see PageTransition): the new page fades in sliding up 8px while the old one fades out (they overlap).
        'page-in': { from: { opacity: '0', transform: 'translateY(8px)' }, to: { opacity: '1', transform: 'translateY(0)' } },
        // Category menu dropdown (see CategoryMenuDropdown): the panel is revealed from its top edge downwards (the
        // clip's bottom edge travels from the top to the bottom of the panel) while it slides down 12px; opacity only
        // does a quick fade over the first part so the reveal, not a fade, is what you see. The clip stays 24px
        // outside the panel on the other three sides so its shadow isn't cut. Applied to the menu itself, never to
        // Radix's outer positioning wrapper (that one carries the menu's position as a transform).
        'menu-in': {
          '0%': { opacity: '0', transform: 'translateY(-12px)', clipPath: 'inset(-24px -24px 100% -24px)' },
          '35%': { opacity: '1' },
          '100%': { opacity: '1', transform: 'translateY(0)', clipPath: 'inset(-24px -24px -24px -24px)' },
        },
        'menu-out': {
          '0%': { opacity: '1', transform: 'translateY(0)', clipPath: 'inset(-24px -24px -24px -24px)' },
          '65%': { opacity: '1' },
          '100%': { opacity: '0', transform: 'translateY(-12px)', clipPath: 'inset(-24px -24px 100% -24px)' },
        },
        // Dark confirmation toast (see Toast variant="dark"): rises 16px while fading in, sinks 16px while fading out.
        'toast-in': { from: { opacity: '0', transform: 'translateY(16px)' }, to: { opacity: '1', transform: 'translateY(0)' } },
        'toast-out': { from: { opacity: '1', transform: 'translateY(0)' }, to: { opacity: '0', transform: 'translateY(16px)' } },
        // Loading overlay (see LoadingOverlay): the red core grows and glows, then settles back.
        'core-pulse': {
          '0%, 100%': { transform: 'scale(0.85)', boxShadow: '0 0 0 0 rgba(220, 38, 38, 0)' },
          '50%': { transform: 'scale(1.2)', boxShadow: '0 0 10px 2px rgba(220, 38, 38, 0.45)' },
        },
        // Tab panel swap on the product page (see TabPanelTransition).
        'tab-in': { from: { opacity: '0', transform: 'translateY(6px)' }, to: { opacity: '1', transform: 'translateY(0)' } },
        // Special deals heading bolt (see SpecialDealsSection): a slow, gentle 1 -> 1.1 swell.
        'bolt-pulse': { '0%, 100%': { transform: 'scale(1)' }, '50%': { transform: 'scale(1.1)' } },
      },
      animation: {
        'fade-in': 'fade-in 300ms ease-out',
        'fade-out': 'fade-out 300ms ease-out forwards',
        'slide-in-right': 'slide-in-right 300ms ease-out',
        'slide-out-right': 'slide-out-right 300ms ease-out forwards',
        // `backwards` (not `both`): once it ends no transform is left on the page, so position:fixed/sticky
        // elements inside pages behave exactly as before.
        'page-in': 'page-in 240ms ease-out backwards',
        'tab-in': 'tab-in 220ms ease-out backwards',
        'bolt-pulse': 'bolt-pulse 2.4s ease-in-out infinite',
        'toast-in': 'toast-in 260ms cubic-bezier(0.16, 1, 0.3, 1) backwards',
        'toast-out': 'toast-out 200ms ease-in forwards',
        // A gentle ease-out: the reveal starts softly and keeps travelling (≈40% open after a quarter of the time,
        // 80% after 40%) instead of showing most of the panel in the first frames.
        'menu-in': 'menu-in 480ms cubic-bezier(0.35, 0.3, 0.25, 1) backwards',
        // Ease-in-out so the panel visibly folds up the whole way (a pure ease-in barely moved for the first half and
        // then snapped shut). `forwards` holds the folded-up state until Radix removes the menu when it ends.
        'menu-out': 'menu-out 420ms cubic-bezier(0.4, 0, 0.4, 1) forwards',
      },
    },
  },
  plugins: [],
};
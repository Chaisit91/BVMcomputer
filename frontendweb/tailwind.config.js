// Every colour and font comes from src/tokens.css, so the whole shop is themed in one place.
const token = (name) => `rgb(var(--${name}) / <alpha-value>)`;
const slate = Object.fromEntries([50, 100, 200, 300, 400, 500, 600, 700, 800, 900].map((step) => [step, token(`slate-${step}`)]));

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{html,js,jsx,ts,tsx}'],
  theme: {
    // Drafted corners: nearly square. `full` stays for avatars, switches, dots and counters.
    borderRadius: { none: '0', sm: '2px', DEFAULT: '2px', md: '2px', lg: '3px', xl: '3px', '2xl': '4px', '3xl': '4px', full: '9999px' },
    extend: {
      colors: {
        brand: { DEFAULT: token('brand'), light: token('brand-light'), dark: token('brand-dark') },
        ink: { DEFAULT: token('ink'), light: token('ink-light') },
        slate,
        red: { 50: token('red-50'), 100: token('red-100'), 200: token('red-200'), 300: token('red-300'), 400: token('red-400'), 500: token('brand'), 600: token('brand'), 700: token('brand-dark') },
        chrome: { DEFAULT: token('chrome'), deep: token('chrome-deep') },
        line: token('line-soft'),
        row: { DEFAULT: token('row'), hover: token('row-hover') },
      },
      fontFamily: {
        sans: ['var(--font-body)'],
        display: ['var(--font-display)'],
      },
      boxShadow: {
        // Lines do the separating; shadows are only a hint of lift.
        sm: '0 1px 0 rgb(var(--ink) / 0.05)',
        card: '0 1px 0 rgb(var(--ink) / 0.06), 0 10px 20px -14px rgb(var(--ink) / 0.35)',
      },
      // Borders separate the sheets, so the faintest step is drawn one step stronger.
      borderColor: { slate: { 100: slate[200] } },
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
        // Navbar cart reaction (see CartButton): red rings and a soft wave spreading out from the button. No fill-mode: both
        // elements are opacity-0 at rest and CartButton removes them from the DOM on a 700ms timer.
        // Sonar rings grow their real size (inset), not scale, so the 1.5px line and its glow stay thin and soft as they
        // travel out from the 44px button: -9px = 1.4x, -13px = 1.6x. Growing and fading are separate animations so
        // the ring can shoot out fast (ease-out) but fade gradually, staying visible while it travels.
        'cart-sonar-grow': { from: { inset: '0px' }, to: { inset: '-9px' } },
        'cart-sonar-fade': { from: { opacity: '0.8' }, to: { opacity: '0' } },
        'cart-sonar-2-grow': { from: { inset: '0px' }, to: { inset: '-13px' } },
        // Energy wave: a soft red halo that pushes out from the button's edge and fades, filling the space the rings
        // travel through so the burst reads as light spreading out, not just lines growing.
        'cart-wave': {
          '0%': { opacity: '1', boxShadow: '0 0 0 0 rgba(220, 38, 38, 0.5), 0 0 10px 2px rgba(220, 38, 38, 0.45)' },
          '100%': { opacity: '1', boxShadow: '0 0 0 10px rgba(220, 38, 38, 0), 0 0 10px 12px rgba(220, 38, 38, 0)' },
        },
        'cart-sonar-2-fade': { from: { opacity: '0.55' }, to: { opacity: '0' } },
        // Soft red light behind the button: brightest right away, then spreads out and fades.
        'cart-glow': {
          '0%': { transform: 'scale(0.7)', opacity: '0' },
          '20%': { transform: 'scale(1)', opacity: '1' },
          '100%': { transform: 'scale(1.45)', opacity: '0' },
        },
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
        'cart-sonar': 'cart-sonar-grow 800ms cubic-bezier(0.22, 1, 0.36, 1), cart-sonar-fade 800ms cubic-bezier(0.4, 0, 0.6, 1)',
        'cart-wave': 'cart-wave 800ms cubic-bezier(0.25, 0.8, 0.4, 1)',
        // The second ring starts 130ms later; it's opacity-0 until then.
        'cart-sonar-2': 'cart-sonar-2-grow 900ms cubic-bezier(0.22, 1, 0.36, 1) 130ms, cart-sonar-2-fade 900ms cubic-bezier(0.4, 0, 0.6, 1) 130ms',
        'cart-glow': 'cart-glow 800ms ease-out',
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
/** @type {import('tailwindcss').Config} */

// Colors are driven by CSS custom properties (see Layout.astro) so the whole
// palette can swap between dark and light themes at runtime. Each variable
// holds space-separated RGB channels, wrapped here with <alpha-value> so that
// Tailwind opacity modifiers (e.g. bg-ok/[0.07], border-accent/40) keep working.
const withVar = (name) => `rgb(var(${name}) / <alpha-value>)`

export default {
  content: ['./src/**/*.{astro,html,js,jsx,ts,tsx}'],
  darkMode: ['selector', '[data-theme="dark"]'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Inter Tight"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
      colors: {
        bg: withVar('--c-bg'),
        surface: withVar('--c-surface'),
        line: withVar('--c-line'),
        line2: withVar('--c-line2'),
        dim: withVar('--c-dim'),
        dimmer: withVar('--c-dimmer'),
        muted: withVar('--c-muted'),
        ink: withVar('--c-ink'),
        accent: withVar('--c-accent'),
        ok: withVar('--c-ok'),
        bad: withVar('--c-bad'),
      },
    },
  },
  plugins: [],
}

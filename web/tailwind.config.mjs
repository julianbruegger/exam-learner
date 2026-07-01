/** @type {import('tailwindcss').Config} */
export default {
  content: ['./src/**/*.{astro,html,js,jsx,ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Inter Tight"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
      colors: {
        bg: '#0A0A0A',
        surface: '#0F0F0F',
        line: '#1A1A1A',
        line2: '#262626',
        dim: '#404040',
        dimmer: '#2A2A2A',
        muted: '#737373',
        ink: '#FAFAFA',
        accent: '#FF3D00',
        ok: '#4ADE80',
        bad: '#F87171',
      },
    },
  },
  plugins: [],
}

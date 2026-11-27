/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      // Two accents only: `eligible` (a match holds) and `caution` (verify it).
      // Everything else is ink on white — no second palette competing for eyes.
      colors: {
        ink: '#0F172A',
        canvas: '#FFFFFF',
        surface: '#F8FAFC',
        line: '#E2E8F0',
        'line-strong': '#CBD5E1',
        eligible: '#047857',
        'eligible-soft': '#ECFDF5',
        caution: '#B45309',
        'caution-soft': '#FFFBEB',
      },
      fontFamily: {
        display: ['"Playfair Display"', 'Georgia', 'serif'],
        body: ['"Plus Jakarta Sans"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      // One ramp: 12 / 14 / 16 / 18 / 20 / 24 / 32 / 44
      fontSize: {
        xs: ['0.75rem', { lineHeight: '1.1rem' }],
        sm: ['0.875rem', { lineHeight: '1.35rem' }],
        base: ['1rem', { lineHeight: '1.6rem' }],
        lg: ['1.125rem', { lineHeight: '1.7rem' }],
        xl: ['1.25rem', { lineHeight: '1.8rem' }],
        '2xl': ['1.5rem', { lineHeight: '1.95rem' }],
        '3xl': ['2rem', { lineHeight: '2.4rem' }],
        '4xl': ['2.75rem', { lineHeight: '3.1rem' }],
      },
      // Tailwind's own radius scale is the system (lg = 12px for controls and
      // cards). `pill` is the only opt-in extra, for round controls.
      borderRadius: {
        pill: '9999px',
      },
      // Two elevations: resting cards, and floating overlays.
      boxShadow: {
        card: '0 1px 2px rgba(15, 23, 42, 0.06), 0 1px 3px rgba(15, 23, 42, 0.08)',
        overlay: '0 10px 30px -8px rgba(15, 23, 42, 0.22)',
      },
    },
  },
  plugins: [],
}

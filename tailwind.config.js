const token = (name) => `rgb(var(--${name}) / <alpha-value>)`;

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    fontSize: {
      xs: ['0.75rem', { lineHeight: '1.125rem' }],
      sm: ['0.8125rem', { lineHeight: '1.25rem' }],
      base: ['0.875rem', { lineHeight: '1.375rem' }],
      lg: ['1rem', { lineHeight: '1.5rem' }],
      xl: ['1.1875rem', { lineHeight: '1.625rem' }],
      '2xl': ['1.5rem', { lineHeight: '1.875rem' }],
      '3xl': ['2rem', { lineHeight: '2.25rem' }],
      '4xl': ['2.625rem', { lineHeight: '2.75rem' }],
      '5xl': ['3.75rem', { lineHeight: '1' }],
      '6xl': ['5.25rem', { lineHeight: '1' }],
    },
    extend: {
      colors: {
        plane: token('plane'),
        well: token('well'),
        sheet: token('sheet'),
        raised: token('raised'),
        line: { DEFAULT: token('line'), strong: token('line-strong') },
        fg: { DEFAULT: token('fg'), 2: token('fg-2'), 3: token('fg-3') },
        cpu: { DEFAULT: token('cpu'), 2: token('cpu-2'), 3: token('cpu-3') },
        mem: { DEFAULT: token('mem'), 2: token('mem-2') },
        disk: token('disk'),
        net: token('net'),
        alt: token('alt'),
        ok: { DEFAULT: token('ok'), ink: token('ok-ink') },
        warn: { DEFAULT: token('warn'), ink: token('warn-ink') },
        crit: { DEFAULT: token('crit'), ink: token('crit-ink') },
      },
      fontFamily: {
        sans: ['Mona Sans Variable', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono Variable', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      boxShadow: {
        pop: '0 24px 60px -12px rgb(0 0 0 / 0.7), 0 8px 20px -8px rgb(0 0 0 / 0.5)',
      },
      keyframes: {
        enter: {
          from: { opacity: '0', transform: 'translateY(6px)' },
          to: { opacity: '1', transform: 'none' },
        },
        pop: {
          from: { opacity: '0', transform: 'translateY(-4px) scale(0.98)' },
          to: { opacity: '1', transform: 'none' },
        },
        fade: { from: { opacity: '0' }, to: { opacity: '1' } },
        rise: { from: { clipPath: 'inset(100% 0 0 0)' }, to: { clipPath: 'inset(0)' } },
        pulseSoft: { '0%, 100%': { opacity: '1' }, '50%': { opacity: '0.35' } },
      },
      animation: {
        enter: 'enter 0.28s cubic-bezier(0.22, 1, 0.36, 1) backwards',
        pop: 'pop 0.16s cubic-bezier(0.22, 1, 0.36, 1) backwards',
        fade: 'fade 0.18s ease-out backwards',
        rise: 'rise 0.8s cubic-bezier(0.22, 1, 0.36, 1) backwards',
        pulseSoft: 'pulseSoft 1.8s ease-in-out infinite',
      },
    },
  },
  plugins: [
    ({ addVariant }) => {
      addVariant('narrow', '@container (max-width: 719px)');
      addVariant('wide', '@container (min-width: 720px)');
    },
  ],
};

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          'InterVariable', 'Inter', 'system-ui', '-apple-system',
          'Segoe UI', 'Roboto', 'sans-serif',
        ],
        mono: [
          'JetBrains Mono', 'ui-monospace', 'SFMono-Regular',
          'Menlo', 'Consolas', 'monospace',
        ],
      },
      colors: {
        argus: {
          // Layered background: bg (page) -> surface (sidebar) -> card (tile) -> card-elevated (hover)
          bg: '#0b1020',
          surface: '#121a2e',
          card: '#182238',
          'card-elevated': '#1f2a44',
          border: '#273349',
          'border-strong': '#334661',
          accent: '#4f8cff',
          'accent-hover': '#3b74e8',
          'accent-soft': 'rgba(79, 140, 255, 0.14)',
          success: '#34d399',
          'success-soft': 'rgba(52, 211, 153, 0.14)',
          warning: '#fbbf24',
          'warning-soft': 'rgba(251, 191, 36, 0.14)',
          danger: '#f87171',
          'danger-soft': 'rgba(248, 113, 113, 0.14)',
          violet: '#a78bfa',
          'violet-soft': 'rgba(167, 139, 250, 0.14)',
          muted: '#64748b',
          text: '#eef2f8',
          'text-secondary': '#9aa7bd',
        },
      },
      boxShadow: {
        'tile': '0 1px 0 0 rgba(255,255,255,0.03) inset, 0 8px 24px -12px rgba(0,0,0,0.5)',
        'tile-hover': '0 1px 0 0 rgba(255,255,255,0.05) inset, 0 12px 32px -12px rgba(0,0,0,0.6)',
        'accent-glow': '0 0 0 1px rgba(79,140,255,0.4), 0 8px 24px -6px rgba(79,140,255,0.3)',
      },
      backgroundImage: {
        'page-gradient':
          'radial-gradient(1200px 500px at 10% -10%, rgba(79,140,255,0.08), transparent 60%),' +
          'radial-gradient(900px 400px at 100% 0%, rgba(167,139,250,0.06), transparent 60%)',
        'tile-gradient':
          'linear-gradient(180deg, rgba(255,255,255,0.02), rgba(255,255,255,0))',
      },
      keyframes: {
        'fade-in': {
          from: { opacity: '0', transform: 'translateY(6px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        'fade-in-up': {
          from: { opacity: '0', transform: 'translateY(12px) scale(0.98)' },
          to: { opacity: '1', transform: 'translateY(0) scale(1)' },
        },
        'slide-in': {
          from: { opacity: '0', transform: 'translateX(-8px)' },
          to: { opacity: '1', transform: 'translateX(0)' },
        },
        'pulse-dot': {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.4' },
        },
        'shimmer': {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
      },
      animation: {
        'fade-in': 'fade-in 300ms ease-out',
        'fade-in-up': 'fade-in-up 350ms cubic-bezier(0.16, 1, 0.3, 1)',
        'slide-in': 'slide-in 250ms ease-out',
        'pulse-dot': 'pulse-dot 1.8s ease-in-out infinite',
        'shimmer': 'shimmer 2s linear infinite',
      },
    },
  },
  plugins: [],
}

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        argus: {
          bg: '#0f1419',
          surface: '#1a2332',
          card: '#1e293b',
          border: '#2d3a4a',
          accent: '#3b82f6',
          'accent-hover': '#2563eb',
          success: '#22c55e',
          warning: '#f59e0b',
          danger: '#ef4444',
          muted: '#64748b',
          text: '#e2e8f0',
          'text-secondary': '#94a3b8',
        },
      },
    },
  },
  plugins: [],
}

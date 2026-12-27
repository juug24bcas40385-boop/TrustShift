/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          950: '#070D19',
          900: '#0B1220',
          850: '#111B2E',
          800: '#162238',
          700: '#1E2F4D',
          600: '#2A4068',
        },
        brand: {
          50: '#EFF6FF',
          100: '#DBEAFE',
          500: '#3B82F6',
          600: '#2563EB',
          700: '#1D4ED8',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 3px 0 rgba(11, 18, 32, 0.06), 0 1px 2px -1px rgba(11, 18, 32, 0.04)',
        elevated: '0 10px 25px -5px rgba(11, 18, 32, 0.08), 0 4px 10px -6px rgba(11, 18, 32, 0.04)',
      },
    },
  },
  plugins: [],
};

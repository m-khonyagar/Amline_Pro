/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: '#0B6E4F',
          foreground: '#ffffff',
          muted: '#0B6E4F20',
        },
        accent: {
          DEFAULT: '#D4AF37',
          foreground: '#1a1a1a',
        },
        surface: {
          DEFAULT: '#f8faf9',
          dark: '#0f1412',
        },
      },
      fontFamily: {
        sans: ['Vazirmatn', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
}

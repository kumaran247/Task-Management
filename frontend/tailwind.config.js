/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#fff1f0',
          100: '#ffe1df',
          200: '#ffc8c4',
          300: '#ffa29c',
          400: '#f87168',
          500: '#e44332',
          600: '#d33e31',
          700: '#b22e23',
          800: '#922920',
          900: '#792821',
          950: '#42100c',
        }

      },
      fontFamily: {
        sans: ['Inter', 'Outfit', 'system-ui', '-apple-system', 'sans-serif'],
      }
    },
  },
  plugins: [],
}

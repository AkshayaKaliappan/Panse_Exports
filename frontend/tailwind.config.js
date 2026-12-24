/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        floral: {
          navy: '#153A50',      // Deep Navy
          steel: '#568094',     // Steel Blue
          muted: '#719BAF',     // Muted Blue
          soft: '#87B1C8',      // Soft Blue
          powder: '#AAD0E2',    // Powder Blue
          light: '#F4F7F9',     // Main background
          border: '#D8E3E9',    // Light borders
          darkbg: '#0F1E29',    // Dark mode main background
          darkcard: '#162836',  // Dark mode card
          darkborder: '#233F53' // Dark mode border
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      }
    },
  },
  plugins: [],
}


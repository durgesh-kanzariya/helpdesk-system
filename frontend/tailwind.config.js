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
        slate: {
          50: '#faf9f6',
          100: '#f1efe9',
          200: '#e4dfd5',
          300: '#d3cdc2',
          400: '#a9a398',
          500: '#898278',
          600: '#6d675e',
          700: '#514c44',
          800: '#37332d',
          900: '#28251f',
          950: '#1d1a16',
        },
        blue: {
          50: '#f8efeb',
          100: '#f0e1d9',
          200: '#e5c9bb',
          300: '#d3a894',
          400: '#bf8065',
          500: '#a84f36',
          600: '#9b482f',
          700: '#8f422d',
          800: '#793824',
          900: '#632e1f',
          950: '#3a1b13',
        },
        brand: {
          50: '#eff6ff',
          100: '#dbeafe',
          200: '#bfdbfe',
          300: '#93c5fd',
          400: '#60a5fa',
          500: '#3b82f6',
          600: '#2563eb', // Primary enterprise blue
          700: '#1d4ed8',
          800: '#1e40af',
          900: '#1e3a8a',
          950: '#172554',
        },
      },
    },
  },
  plugins: [],
};

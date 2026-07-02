/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx,ts,tsx}"],
  theme: {
    extend: {
      colors: {
        navy: {
          DEFAULT: "#0a1f44",
          light:   "#1a3a6e",
          dark:    "#060f24",
        },
        orange: {
          DEFAULT: "#e85d04",
          light:   "#fb8500",
          dark:    "#c44b00",
        },
        red: {
          DEFAULT: "#c1121f",
          light:   "#e63946",
          dark:    "#900d18",
        },
      },
      fontFamily: {
        display: ["'Merriweather'",   "Georgia", "serif"],
        body:    ["'Source Sans 3'",  "Arial",   "sans-serif"],
      },
      fontSize: {
        'base': ['17px', '1.75'],
        'lg':   ['19px', '1.75'],
        'xl':   ['21px', '1.7'],
        '2xl':  ['24px', '1.6'],
        '3xl':  ['28px', '1.5'],
        '4xl':  ['34px', '1.4'],
        '5xl':  ['42px', '1.2'],
        '6xl':  ['52px', '1.1'],
        '7xl':  ['64px', '1.05'],
      },
      spacing: {
        '18': '4.5rem',
        '22': '5.5rem',
      },
      animation: {
        "fade-up": "fadeUp 0.6s ease-out forwards",
        "fade-in": "fadeIn 0.5s ease-out forwards",
      },
      keyframes: {
        fadeUp: {
          "0%":   { opacity: "0", transform: "translateY(20px)" },
          "100%": { opacity: "1", transform: "translateY(0)"    },
        },
        fadeIn: {
          "0%":   { opacity: "0" },
          "100%": { opacity: "1" },
        },
      },
    },
  },
  plugins: [],
}

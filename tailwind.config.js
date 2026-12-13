/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Inter", "ui-sans-serif", "system-ui", "sans-serif"],
        display: ["Raleway", "Inter", "ui-sans-serif", "sans-serif"],
      },
      colors: {
        // theme tokens (values in src/index.css)
        ink: "rgb(var(--ink) / <alpha-value>)", // page background
        panel: "rgb(var(--panel) / <alpha-value>)", // raised band / footer
        fg: "rgb(var(--fg) / <alpha-value>)", // main text and borders
        accent: "rgb(var(--accent) / <alpha-value>)", // gold text
        leaf: "rgb(var(--leaf) / <alpha-value>)", // green icons
        onbrand: "rgb(var(--onbrand) / <alpha-value>)", // text on brand gradient
        tile: "rgb(var(--tile) / <alpha-value>)", // icon tile background
        tilefg: "rgb(var(--tilefg) / <alpha-value>)", // icon tile glyph
        blob1: "rgb(var(--blob1) / <alpha-value>)", // glow blobs
        blob2: "rgb(var(--blob2) / <alpha-value>)",
        gold: {
          DEFAULT: "#e0b03c",
          soft: "#f6e3a1",
          deep: "#8a6516",
        },
        lime: "#b9d65c",
        forest: {
          DEFAULT: "#0f3d29",
          light: "#1a4a35",
        },
      },
      maxWidth: {
        page: "1152px",
      },
      backgroundImage: {
        "brand-gradient": "linear-gradient(90deg, rgb(var(--b1)), rgb(var(--b2)))",
      },
    },
  },
  plugins: [],
};

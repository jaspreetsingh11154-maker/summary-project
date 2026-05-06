import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  darkMode: 'class', // Enable class-based dark mode
  theme: {
    extend: {
      colors: {
        background: "var(--background)",
        foreground: "var(--foreground)",
        // Humane Palette
        sage: {
          50: '#F4F7F6',
          100: '#E7F0DC',
          600: '#4C6B5F',
          700: '#3D5A4F',
          900: '#1E2923',
        },
        terracotta: {
          500: '#D97757',
          600: '#C06548',
        }
      },
    },
  },
  plugins: [],
};
export default config;

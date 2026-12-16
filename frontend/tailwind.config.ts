import type { Config } from 'tailwindcss'

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        anthracite: '#211E1C',
        soft: '#645D58',
        line: '#E7E3DF',
        fog: '#F7F5F3',
        rose: '#F2D9D9',
        cream: '#FDF6F0',
        // taupe = doré de la marque, réservé aux touches ; gold = sa version lisible pour le texte
        taupe: '#C9A96E',
        gold: '#84632A',
      },
      fontFamily: {
        logo: ['Cormorant Garamond', 'Georgia', 'serif'],
        sans: ['DM Sans', 'Inter', 'sans-serif'],
      },
      borderRadius: {
        xl: '0.625rem',
        '2xl': '0.875rem',
      },
    },
  },
  plugins: [],
} satisfies Config

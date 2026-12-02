/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#F6F6F2',
        surface: '#FFFFFF',
        muted: '#F0F0EA',
        border: '#E8E8E2',
        ink: {
          DEFAULT: '#252824',
          secondary: '#777B73',
        },
        accent: {
          DEFAULT: '#D97745',
          hover: '#C46636',
          soft: '#F8EDE5',
        },
        sage: {
          DEFAULT: '#657B63',
          soft: '#EAF0E8',
        },
        status: {
          reported: '#C77B48',
          assigned: '#D5A04C',
          inProgress: '#67839B',
          submitted: '#9B83B2',
          verified: '#6C9272',
          closed: '#54765C',
          rejected: '#C9685B',
          cancelled: '#96968E',
        },
      },
      fontFamily: {
        sans: ['Manrope', 'Inter', 'system-ui', 'sans-serif'],
        secondary: ['Inter', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};

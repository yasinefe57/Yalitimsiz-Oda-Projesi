/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./App.{js,jsx,ts,tsx}', './src/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        canvas: {
          dark: '#090D16',
          light: '#F4F7FB',
        },
        focus: {
          dark: '#F43F5E',
          light: '#E11D48',
        },
        available: {
          dark: '#10B981',
          light: '#059669',
        },
        warning: {
          dark: '#F59E0B',
          light: '#D97706',
        },
        accent: {
          dark: '#6366F1',
          light: '#4F46E5',
        },
      },
    },
  },
  plugins: [],
};

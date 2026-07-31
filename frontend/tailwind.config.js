/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ["class"],
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'Outfit', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
      },
      borderRadius: {
        lg: 'var(--radius)',
        md: 'calc(var(--radius) - 2px)',
        sm: 'calc(var(--radius) - 4px)'
      },
      boxShadow: {
        'airbnb': '0 0 0 1px rgba(0,0,0,0.04), 0 2px 6px rgba(0,0,0,0.04), 0 4px 12px rgba(0,0,0,0.08)',
        'airbnb-hover': '0 0 0 1px rgba(0,0,0,0.06), 0 4px 12px rgba(0,0,0,0.08), 0 8px 20px rgba(0,0,0,0.12)',
      },
      colors: {
        canvas: '#FFFFFF',
        ink: '#222222',
        body: '#3F3F3F',
        mutedText: '#6A6A6A',
        hairline: '#DDDDDD',
        'hairline-soft': '#EBEBEB',
        'surface-soft': '#F7F7F7',
        'surface-strong': '#F2F2F2',
        teal: {
          50: '#F0FDFA',
          100: '#CCFBF1',
          500: '#14B8A6',
          600: '#0D9488',
          700: '#0F766E',
          800: '#115E59',
        },
        cream: {
          warm: '#FFFFFF',
        },
        cobalt: {
          royal: '#0D9488',
        },
        background: 'hsl(var(--background))',
        foreground: 'hsl(var(--foreground))',
        card: {
          DEFAULT: 'hsl(var(--card))',
          foreground: 'hsl(var(--card-foreground))'
        },
        popover: {
          DEFAULT: 'hsl(var(--popover))',
          foreground: 'hsl(var(--popover-foreground))'
        },
        primary: {
          DEFAULT: '#0D9488',
          foreground: '#FFFFFF'
        },
        secondary: {
          DEFAULT: '#F7F7F7',
          foreground: '#222222'
        },
        muted: {
          DEFAULT: '#F7F7F7',
          foreground: '#6A6A6A'
        },
        accent: {
          DEFAULT: '#F0FDFA',
          foreground: '#0F766E'
        },
        destructive: {
          DEFAULT: '#C13515',
          foreground: '#FFFFFF'
        },
        border: '#DDDDDD',
        input: '#DDDDDD',
        ring: '#0D9488',
        chart: {
          '1': '#0D9488',
          '2': '#0F766E',
          '3': '#14B8A6',
          '4': '#F59E0B',
          '5': '#6366F1'
        }
      },
      keyframes: {
        'accordion-down': { from: { height: '0' }, to: { height: 'var(--radix-accordion-content-height)' } },
        'accordion-up': { from: { height: 'var(--radix-accordion-content-height)' }, to: { height: '0' } },
      },
      animation: {
        'accordion-down': 'accordion-down 0.2s ease-out',
        'accordion-up': 'accordion-up 0.2s ease-out',
      },
    }
  },
  plugins: [require("tailwindcss-animate")],
}

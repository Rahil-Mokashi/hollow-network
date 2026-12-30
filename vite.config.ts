import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // e2e/ belongs to Playwright.
  test: { include: ['src/**/*.test.ts'] },
})

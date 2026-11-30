import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react()],
  // grounding/work/ holds a whole Buildroot tree, with its own test files.
  server: { watch: { ignored: ['**/grounding/work/**'] } },
  test: { include: ['src/**/*.test.{ts,tsx}'], environment: 'jsdom', setupFiles: ['src/test/setup.ts'] },
})

import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

// React Flow measures its container; jsdom has no layout engine.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
}

afterEach(cleanup)

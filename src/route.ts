import { useSyncExternalStore } from 'react'

export type Route = { page: 'garage' } | { page: 'project'; id: string }

export const garagePath = '#/'
export const projectPath = (id: string) => `#/p/${encodeURIComponent(id)}`

export function parseRoute(hash: string): Route {
  const match = /^#\/p\/([^/]+)$/.exec(hash)
  if (!match) return { page: 'garage' }
  try {
    return { page: 'project', id: decodeURIComponent(match[1]!) }
  } catch {
    return { page: 'garage' }
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener('hashchange', onChange)
  return () => window.removeEventListener('hashchange', onChange)
}

export function useRoute(): Route {
  return parseRoute(useSyncExternalStore(subscribe, () => window.location.hash))
}

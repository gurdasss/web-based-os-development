const paths: Readonly<Record<string, string>> = {
  Services: 'M4 5h16v14H4zM8 10l3 2.5L8 15M13 15h3',
  'Base system': 'M4 6c0-4 16-4 16 0v12c0 4-16 4-16 0zM4 6c0 4 16 4 16 0M4 12c0 4 16 4 16 0',
}

export function CategoryIcon({ category }: { category: string }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={paths[category] ?? 'M5 5h14v14H5z'} />
    </svg>
  )
}

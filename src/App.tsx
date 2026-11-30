import { Editor } from './components/Editor'
import { Garage } from './components/Garage'
import type { Catalog } from './domain/types'
import { useRoute } from './route'

export function App({ catalog }: { catalog: Catalog }) {
  const route = useRoute()
  return route.page === 'garage' ? <Garage catalog={catalog} /> : <Editor key={route.id} id={route.id} catalog={catalog} />
}

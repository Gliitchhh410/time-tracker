import { createContext } from 'react'

export const PokeContext = createContext<((id: string, name: string) => Promise<void>) | null>(null)

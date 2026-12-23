import type { Category } from './rows.ts'
export { categories, rowsByCategory, type Category, type Row } from './rows.ts'

export type Source = {
  url: string
  publisher: string
  title?: string
  date?: string
  tier: 'official' | 'press' | 'community'
  archiveUrl?: string
  quote?: string
}

export type Event = {
  date: string
  action: 'unavailable' | 'paused' | 'restricted' | 'reopened' | 'extended' | 'denied'
  rows: string[]
  until?: string | null
  summary: string
  summaryBn?: string
  sources: Source[]
}

export type Handles = {
  x?: string
  facebook?: string
  instagram?: string
}

export type Entity = {
  id: string
  category: Category
  name: string
  nameBn?: string
  aliases: string[]
  country?: string
  city?: string
  domain?: string
  checked?: string
  events: Event[]
  stillOpen?: { name: string; note?: string }[]
  photo?: { src: string; credit: string; url?: string }
  handles?: Handles
  officials?: ({ name: string } & Handles)[]
}

export type VisaFree = {
  source: { url: string; title: string; retrieved: string; license: string }
  destinations: {
    country: string
    name: string
    nameBn?: string
    access: 'visa-free' | 'voa' | 'evisa'
    days?: number | null
  }[]
}

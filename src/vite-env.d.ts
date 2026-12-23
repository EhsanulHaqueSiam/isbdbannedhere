/// <reference types="vite/client" />
declare const __BUILD_DATE__: string
declare const __DATA_HASH__: string

declare module 'virtual:places-index' {
  const places: Record<string, [name: string, href: string]>
  export default places
}

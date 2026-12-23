import { useEffect, useState } from 'react'
import type { ShapePayload } from '../data/payloads.ts'
import { getShape } from '../data/tools-api.ts'

/** Outlines for the countries on screen. The page ships with its first ones; the rest load when picked. */
export function useShapes(codes: string[], first: ShapePayload[]) {
  const [shapes, setShapes] = useState(first)
  const missing = codes.filter((c) => !shapes.some((s) => s.code === c)).join()
  useEffect(() => {
    if (!missing) return
    let current = true
    void Promise.all(missing.split(',').map((c) => getShape(c))).then((loaded) => {
      if (current) setShapes((old) => [...old, ...loaded.filter((s) => s !== null)])
    })
    return () => { current = false }
  }, [missing])
  return codes.flatMap((c) => shapes.find((s) => s.code === c) ?? [])
}

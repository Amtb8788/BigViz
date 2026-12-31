// The floors of a finished building, from what its prefab reports (rig.levels) and what the
// scene pack says about its use (entity spec `indoor`). Pure data.

import { planLevel } from './plan.js'

/**
 * @param {object} rig prefab rig: W, D, levels = { n, ground, fh, y?, setback?: { from, W, D } }
 * @param {{ layout?: string, uses: string[] | ((floor: number, n: number) => string), titles?: Record<string, string>, look?: object, crew?: string }} indoor
 * @returns {{ index: number, y: number, h: number, use: string, title: string, plan: object }[]}
 */
export function levelsOf(rig, indoor) {
  if (!rig.levels) throw new Error('its prefab does not report rig.levels')
  const { n, ground, fh, y = 0, setback } = rig.levels
  const use = typeof indoor.uses === 'function' ? indoor.uses : (i) => indoor.uses[Math.min(i, indoor.uses.length - 1)]
  return Array.from({ length: n }, (_, i) => {
    const u = use(i, n)
    const { W, D } = setback && i >= setback.from ? setback : rig
    const plan = planLevel({ layout: indoor.layout, use: u, W, D, floor: i, title: indoor.titles?.[i + 1] })
    return { index: i, y: i ? ground + (i - 1) * fh : y, h: i ? fh : ground - y, use: u, title: plan.title, plan }
  })
}

/** height of the roof deck above the building origin */
export const roofOf = (levels) => levels.at(-1).y + levels.at(-1).h

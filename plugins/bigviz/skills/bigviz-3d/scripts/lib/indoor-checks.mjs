// Static checks for buildings that can be entered (entity `indoor` + prefab `rig.levels`).

/**
 * Add the node ids of every floor and room to `out`; report what the engine would refuse.
 * @param {{ err: Function, env: { levelsOf?: Function } }} ctx
 * @param {{ id: string, prefab: string, indoor: object }} ent
 * @param {object|null} rig as built in Node, null when the prefab could not be built
 * @param {Set<string>} out node ids known so far
 */
export function indoorNodes(ctx, ent, rig, out) {
  const where = `entities[${ent.id}].indoor`
  if (!rig || !ctx.env.levelsOf) return
  if (!rig.levels) return ctx.err(where, `prefab "${ent.prefab}" does not report rig.levels, so it cannot be entered`)
  try {
    for (const l of ctx.env.levelsOf(rig, ent.indoor)) {
      const id = `${ent.id}.F${l.index + 1}`
      out.add(id)
      for (const r of [...l.plan.rooms, l.plan.corridor]) if (r) out.add(`${id}.${r.key}`)
    }
  } catch (e) {
    ctx.err(where, e.message)
  }
}

import type { Snapshot } from '../sim-port'
import { walker } from './character'

// Fixed IDs keep local poses between snapshots. A schedule change or restore
// teleports the model without playing a stride across the intervening district.
export function neighbours() {
  const actors = Array.from({ length: 18 }, (_, id) => walker(id))
  const roots = actors.map((actor) => actor.root)
  return {
    roots,
    update(snap: Snapshot, dt: number, time: number) {
      for (const agent of snap.agents) {
        const named = 'node' in agent
        const actor = actors[agent.id]
        const root = actor.root
        root.visible = !named || !!agent.node
        if (!root.visible) continue
        const goal = agent.xCm / 100,
          z = agent.zCm / 100
        const gap = goal - root.position.x
        const reset = named || !dt || Math.abs(gap) > 1
        const step = reset ? 0 : gap * (1 - Math.exp(-dt * 13))
        root.position.set(reset ? goal : root.position.x + step, named ? 0 : 0.1, z)
        root.rotation.y = named
          ? z > 55 || agent.node === 'stove'
            ? Math.PI
            : 0
          : (agent.direction * Math.PI) / 2
        actor.pose(time, dt, Math.abs(step))
      }
    },
  }
}

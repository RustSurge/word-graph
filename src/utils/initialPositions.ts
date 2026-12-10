import type { VocabDataset } from '../types/vocab'

/**
 * Computes deterministic non-overlapping initial (x, y) coordinates arranged as
 * a clean grid of star-shaped group clusters. Used to seed `fcose` with
 * `randomize: false` so layout is 100% deterministic and never hits zero-distance
 * repulsion singularities.
 */
export function computeInitialSeedPositions(
  dataset: VocabDataset
): Map<string, { x: number; y: number }> {
  const positions = new Map<string, { x: number; y: number }>()
  const groupCount = Math.max(dataset.groups.length, 1)
  const cols = Math.ceil(Math.sqrt(groupCount * 1.4))
  const spacingX = 560
  const spacingY = 480

  const groupMembers = new Map<string, typeof dataset.nodes>()
  for (const g of dataset.groups) {
    groupMembers.set(g.id, [])
  }
  for (const n of dataset.nodes) {
    const arr = groupMembers.get(n.groupId)
    if (arr) arr.push(n)
  }

  dataset.groups.forEach((group, gIdx) => {
    const col = gIdx % cols
    const row = Math.floor(gIdx / cols)
    const cx = col * spacingX
    const cy = row * spacingY

    const members = groupMembers.get(group.id) ?? []
    const nonCenters = members.filter((m) => !m.isCenter)
    const center = members.find((m) => m.isCenter)

    if (center) {
      positions.set(center.id, { x: cx, y: cy })
    }

    const total = Math.max(nonCenters.length, 1)
    nonCenters.forEach((node, idx) => {
      // Arrange in concentric rings so dense groups don't overlap
      const ring = idx < 16 ? 0 : idx < 38 ? 1 : 2
      const ringCount =
        ring === 0 ? Math.min(total, 16) : ring === 1 ? Math.min(total - 16, 22) : Math.max(total - 38, 1)
      const ringIdx = ring === 0 ? idx : ring === 1 ? idx - 16 : idx - 38
      const radius = 115 + ring * 78
      const angle = (2 * Math.PI * ringIdx) / ringCount + ring * 0.35
      positions.set(node.id, {
        x: Math.round((cx + Math.cos(angle) * radius) * 10) / 10,
        y: Math.round((cy + Math.sin(angle) * radius) * 10) / 10,
      })
    })
  })

  return positions
}

/**
 * Offline layout precomputation script (for Bun).
 * Usage: bun run scripts/precompute-layout.ts [inputJson] [outputJson]
 *
 * 1. Runs headless Cytoscape + fcose independently per semantic group so every
 *    group forms a compact, non-overlapping internal tree/star.
 * 2. Arranges all groups in an ordered multi-row landscape grid (left-to-right,
 *    top-to-bottom) matching the exact order in `dataset.groups` (and top filter bar).
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import cytoscape from 'cytoscape'
import fcose from 'cytoscape-fcose'
import type { VocabDataset, VocabEdge, VocabGroup, VocabNode } from '../src/types/vocab'
import { computeNodeBoxSize } from '../src/utils/initialPositions'

cytoscape.use(fcose)

const inputPath = resolve(process.argv[2] ?? 'public/data/words-351.json')
const outputPath = resolve(process.argv[3] ?? inputPath)

const raw = readFileSync(inputPath, 'utf-8')
const dataset = JSON.parse(raw) as VocabDataset

function chooseRowCounts(totalGroups: number): number[] {
  if (totalGroups <= 4) return [totalGroups]
  if (totalGroups === 10) return [4, 3, 3]
  if (totalGroups === 12) return [4, 4, 4]
  if (totalGroups === 13) return [5, 5, 3]
  if (totalGroups === 14) return [5, 5, 4]

  const rows = totalGroups <= 8 ? 2 : 3
  const base = Math.floor(totalGroups / rows)
  const rem = totalGroups % rows
  const counts: number[] = []
  for (let i = 0; i < rows; i++) {
    counts.push(base + (i < rem ? 1 : 0))
  }
  return counts
}

function seedGroupPositions(members: VocabNode[]): Map<string, { x: number; y: number }> {
  const pos = new Map<string, { x: number; y: number }>()
  const center = members.find((m) => m.isCenter)
  const others = members.filter((m) => !m.isCenter)
  if (center) pos.set(center.id, { x: 0, y: 0 })

  const total = Math.max(others.length, 1)
  others.forEach((node, idx) => {
    const ring = idx < 14 ? 0 : idx < 36 ? 1 : 2
    const ringCount =
      ring === 0 ? Math.min(total, 14) : ring === 1 ? Math.min(total - 14, 22) : Math.max(total - 36, 1)
    const ringIdx = ring === 0 ? idx : ring === 1 ? idx - 14 : idx - 36
    const radius = 110 + ring * 82
    const angle = (2 * Math.PI * ringIdx) / ringCount + ring * 0.35
    pos.set(node.id, {
      x: Math.cos(angle) * radius,
      y: Math.sin(angle) * radius,
    })
  })
  return pos
}

interface LaidOutGroup {
  group: VocabGroup
  relCoords: Map<string, { dx: number; dy: number }>
  width: number
  height: number
}

function layoutSingleGroup(
  group: VocabGroup,
  members: VocabNode[],
  groupEdges: VocabEdge[],
  isLargeDeck: boolean
): LaidOutGroup {
  const seed = seedGroupPositions(members)
  const sizeMap = new Map<string, { boxW: number; boxH: number }>()

  const elements: cytoscape.ElementDefinition[] = [
    { data: { id: group.id, isGroup: true } },
    ...members.map((n) => {
      const { boxW, boxH } = computeNodeBoxSize(n)
      sizeMap.set(n.id, { boxW, boxH })
      return {
        data: {
          id: n.id,
          parent: group.id,
          isCenter: n.isCenter,
          estWidth: boxW,
          estHeight: boxH,
        },
        position: seed.get(n.id) ?? { x: 0, y: 0 },
      }
    }),
    ...groupEdges.map((e) => ({ data: { id: e.id, source: e.source, target: e.target } })),
  ]

  const groupPadding = isLargeDeck ? '42px' : '34px'
  const cy = cytoscape({
    headless: true,
    styleEnabled: true,
    elements,
    style: [
      {
        selector: 'node[estWidth]',
        style: {
          width: 'data(estWidth)',
          height: 'data(estHeight)',
          padding: '8px',
        },
      },
      {
        selector: 'node[?isGroup]',
        style: {
          padding: groupPadding,
        },
      },
    ],
  })

  const denseGroup = members.length >= 65
  const layout = cy.layout({
    name: 'fcose',
    quality: 'proof',
    randomize: true,
    animate: false,
    packComponents: true,
    nodeRepulsion: () => (denseGroup ? 10500 : isLargeDeck ? 9200 : 8200),
    idealEdgeLength: () => (denseGroup ? 128 : isLargeDeck ? 120 : 114),
    edgeElasticity: () => 0.45,
    nestingFactor: 0.12,
    gravity: denseGroup ? 0.19 : 0.22,
    gravityRangeCompound: 1.5,
    gravityCompound: 1.0,
    numIter: denseGroup ? 3200 : 2800,
  } as cytoscape.LayoutOptions)

  layout.run()

  // Align tilted clusters so every group sits horizontally (principal axis near 0 deg),
  // then run a short overlap-relaxation pass so rectangular node cards stay crisp and unclipped.
  let sumX = 0
  let sumY = 0
  for (const m of members) {
    const p = cy.getElementById(m.id).position()
    sumX += p.x
    sumY += p.y
  }
  const meanX = sumX / Math.max(members.length, 1)
  const meanY = sumY / Math.max(members.length, 1)
  let sxx = 0
  let syy = 0
  let sxy = 0
  for (const m of members) {
    const p = cy.getElementById(m.id).position()
    const dx = p.x - meanX
    const dy = p.y - meanY
    sxx += dx * dx
    syy += dy * dy
    sxy += dx * dy
  }
  const angleRad = 0.5 * Math.atan2(2 * sxy, sxx - syy)
  if (Math.abs((angleRad * 180) / Math.PI) > 10) {
    const cosA = Math.cos(-angleRad)
    const sinA = Math.sin(-angleRad)
    for (const m of members) {
      const node = cy.getElementById(m.id)
      const p = node.position()
      const dx = p.x - meanX
      const dy = p.y - meanY
      node.position({
        x: meanX + dx * cosA - dy * sinA,
        y: meanY + dx * sinA + dy * cosA,
      })
    }
    cy.layout({
      name: 'fcose',
      quality: 'proof',
      randomize: false,
      animate: false,
      packComponents: true,
      nodeRepulsion: () => (denseGroup ? 10500 : isLargeDeck ? 9200 : 8200),
      idealEdgeLength: () => (denseGroup ? 128 : isLargeDeck ? 120 : 114),
      edgeElasticity: () => 0.45,
      nestingFactor: 0.12,
      gravity: denseGroup ? 0.19 : 0.22,
      gravityRangeCompound: 1.5,
      gravityCompound: 1.0,
      numIter: 600,
    } as cytoscape.LayoutOptions).run()
  }

  let minX = Infinity
  let maxX = -Infinity
  let minY = Infinity
  let maxY = -Infinity
  const rawPos = new Map<string, { x: number; y: number }>()

  for (const m of members) {
    const pos = cy.getElementById(m.id).position()
    rawPos.set(m.id, { x: pos.x, y: pos.y })
  }

  cy.destroy()

  // Deterministic rectangle de-overlap pass so card boxes never touch or clip each other
  const padX = isLargeDeck ? 16 : 14
  const padY = isLargeDeck ? 13 : 12
  for (let iter = 0; iter < 140; iter++) {
    let moved = false
    for (let i = 0; i < members.length; i++) {
      for (let j = i + 1; j < members.length; j++) {
        const a = members[i]
        const b = members[j]
        const pa = rawPos.get(a.id)!
        const pb = rawPos.get(b.id)!
        const sa = sizeMap.get(a.id)!
        const sb = sizeMap.get(b.id)!

        const reqX = (sa.boxW + sb.boxW) / 2 + padX
        const reqY = (sa.boxH + sb.boxH) / 2 + padY
        const dx = pb.x - pa.x
        const dy = pb.y - pa.y
        const overlapX = reqX - Math.abs(dx)
        const overlapY = reqY - Math.abs(dy)
        if (overlapX <= 0 || overlapY <= 0) continue

        moved = true
        const wa = a.isCenter ? 0.15 : b.isCenter ? 0.85 : 0.5
        const wb = 1 - wa
        // Prefer nudging along the axis with less penetration to keep local branching intact
        if (overlapX * 0.72 < overlapY) {
          const dirX = dx === 0 ? (i % 2 === 0 ? 1 : -1) : Math.sign(dx)
          const shift = overlapX + 0.5
          pa.x -= dirX * shift * wa
          pb.x += dirX * shift * wb
        } else {
          const dirY = dy === 0 ? (j % 2 === 0 ? 1 : -1) : Math.sign(dy)
          const shift = overlapY + 0.5
          pa.y -= dirY * shift * wa
          pb.y += dirY * shift * wb
        }
      }
    }
    if (!moved) break
  }

  for (const m of members) {
    const pos = rawPos.get(m.id)!
    const sz = sizeMap.get(m.id)!
    minX = Math.min(minX, pos.x - sz.boxW / 2)
    maxX = Math.max(maxX, pos.x + sz.boxW / 2)
    minY = Math.min(minY, pos.y - sz.boxH / 2)
    maxY = Math.max(maxY, pos.y + sz.boxH / 2)
  }

  const cx = (minX + maxX) / 2
  const cyMid = (minY + maxY) / 2
  const relCoords = new Map<string, { dx: number; dy: number }>()
  for (const [id, p] of rawPos) {
    relCoords.set(id, { dx: p.x - cx, dy: p.y - cyMid })
  }

  // Account for Cytoscape group box padding (30px each side) + top title badge (~24px)
  const boxPadX = 64
  const boxPadY = 82
  return {
    group,
    relCoords,
    width: maxX - minX + boxPadX,
    height: maxY - minY + boxPadY,
  }
}

const isLargeDeck = dataset.nodes.length >= 650
const groupNodesMap = new Map<string, VocabNode[]>()
const nodeGroupMap = new Map<string, string>()

for (const g of dataset.groups) {
  groupNodesMap.set(g.id, [])
}
for (const n of dataset.nodes) {
  nodeGroupMap.set(n.id, n.groupId)
  groupNodesMap.get(n.groupId)?.push(n)
}

const groupEdgesMap = new Map<string, VocabEdge[]>()
for (const g of dataset.groups) {
  groupEdgesMap.set(g.id, [])
}
for (const e of dataset.edges) {
  const sg = nodeGroupMap.get(e.source)
  const tg = nodeGroupMap.get(e.target)
  if (sg && sg === tg) {
    groupEdgesMap.get(sg)?.push(e)
  }
}

const laidOut = dataset.groups.map((g) =>
  layoutSingleGroup(g, groupNodesMap.get(g.id) ?? [], groupEdgesMap.get(g.id) ?? [], isLargeDeck)
)

const rowCounts = chooseRowCounts(laidOut.length)
const rows: LaidOutGroup[][] = []
let cursor = 0
for (const count of rowCounts) {
  rows.push(laidOut.slice(cursor, cursor + count))
  cursor += count
}

const gapX = isLargeDeck ? 76 : 64
const gapY = isLargeDeck ? 84 : 72

const rowHeights = rows.map((row) => Math.max(...row.map((item) => item.height)))
const totalHeight =
  rowHeights.reduce((acc, h) => acc + h, 0) + gapY * Math.max(rows.length - 1, 0)

let currentTopY = -totalHeight / 2
const finalCoords = new Map<string, { x: number; y: number }>()

rows.forEach((row, rIdx) => {
  const rowH = rowHeights[rIdx]
  const rowW =
    row.reduce((acc, item) => acc + item.width, 0) + gapX * Math.max(row.length - 1, 0)
  const rowCenterY = currentTopY + rowH / 2
  let currentLeftX = -rowW / 2

  for (const item of row) {
    const itemCenterX = currentLeftX + item.width / 2
    for (const [id, rel] of item.relCoords) {
      finalCoords.set(id, {
        x: Math.round((itemCenterX + rel.dx) * 10) / 10,
        y: Math.round((rowCenterY + rel.dy) * 10) / 10,
      })
    }
    currentLeftX += item.width + gapX
  }

  currentTopY += rowH + gapY
})

for (const node of dataset.nodes) {
  const pos = finalCoords.get(node.id)
  if (pos) {
    node.x = pos.x
    node.y = pos.y
  }
}

writeFileSync(outputPath, `${JSON.stringify(dataset, null, 2)}\n`, 'utf-8')
console.log(
  `Precomputed ordered grid (${rowCounts.join('+')}) for ${dataset.nodes.length} words -> ${outputPath}`
)

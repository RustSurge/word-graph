/**
 * Offline layout precomputation script (for Bun).
 * Usage: bun run scripts/precompute-layout.ts [inputJson] [outputJson]
 *
 * Precomputes deterministic (x, y) coordinates via headless Cytoscape + fcose
 * so that 351 or 6000+ words open instantaneously on both PC and mobile web
 * using the `preset` layout with zero browser layout lag.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import cytoscape from 'cytoscape'
import fcose from 'cytoscape-fcose'
import type { VocabDataset } from '../src/types/vocab'
import { computeInitialSeedPositions } from '../src/utils/initialPositions'

cytoscape.use(fcose)

const inputPath = resolve(process.argv[2] ?? 'public/data/words-351.json')
const outputPath = resolve(process.argv[3] ?? inputPath)

const raw = readFileSync(inputPath, 'utf-8')
const dataset = JSON.parse(raw) as VocabDataset

const seedPositions = computeInitialSeedPositions(dataset)

const elements: cytoscape.ElementDefinition[] = [
  ...dataset.groups.map((g) => ({ data: { id: g.id, isGroup: true } })),
  ...dataset.nodes.map((n) => ({
    data: { id: n.id, parent: n.groupId, isCenter: n.isCenter },
    position: seedPositions.get(n.id) ?? { x: 0, y: 0 },
  })),
  ...dataset.edges.map((e) => ({ data: { id: e.id, source: e.source, target: e.target } })),
]

const cy = cytoscape({
  headless: true,
  styleEnabled: true,
  elements,
  style: [
    { selector: 'node', style: { width: 72, height: 32, padding: '8px' } },
    { selector: 'node[?isCenter]', style: { width: 100, height: 42, padding: '12px' } },
    { selector: 'node[?isGroup]', style: { padding: '28px' } },
  ],
})

const layout = cy.layout({
  name: 'fcose',
  quality: 'proof',
  randomize: true,
  animate: false,
  packComponents: true,
  nodeRepulsion: () => 5200,
  idealEdgeLength: () => 95,
  nestingFactor: 0.12,
  gravity: 0.25,
  numIter: 2500,
  tile: true,
  tilingPaddingVertical: 36,
  tilingPaddingHorizontal: 36,
} as cytoscape.LayoutOptions)

layout.run()

for (const node of dataset.nodes) {
  const cyNode = cy.getElementById(node.id)
  if (cyNode.length > 0) {
    const pos = cyNode.position()
    node.x = Math.round(pos.x * 10) / 10
    node.y = Math.round(pos.y * 10) / 10
  }
}

cy.destroy()
writeFileSync(outputPath, `${JSON.stringify(dataset, null, 2)}\n`, 'utf-8')
console.log(`Precomputed coordinates for ${dataset.nodes.length} words -> ${outputPath}`)

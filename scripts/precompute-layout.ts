/**
 * Offline layout precomputation script (for Bun).
 * Usage: bun run scripts/precompute-layout.ts [inputJson] [outputJson]
 *
 * Precomputes clean, non-overlapping (x, y) coordinates via headless Cytoscape + fcose
 * using word-length-aware node dimensions so the graph opens instantaneously with
 * stable spatial memory (preset layout) on both PC and mobile web.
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
  ...dataset.nodes.map((n) => {
    const estWidth = n.isCenter
      ? Math.max(108, Math.round(n.word.length * 12 + 36))
      : Math.max(66, Math.round(n.word.length * 9.5 + 26))
    const estHeight = n.isCenter ? 46 : 34
    return {
      data: {
        id: n.id,
        parent: n.groupId,
        isCenter: n.isCenter,
        estWidth,
        estHeight,
      },
      position: seedPositions.get(n.id) ?? { x: 0, y: 0 },
    }
  }),
  ...dataset.edges.map((e) => ({ data: { id: e.id, source: e.source, target: e.target } })),
]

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
        padding: '34px',
      },
    },
  ],
})

const layout = cy.layout({
  name: 'fcose',
  quality: 'proof',
  randomize: true,
  animate: false,
  packComponents: true,
  nodeRepulsion: () => 8200,
  idealEdgeLength: () => 118,
  edgeElasticity: () => 0.45,
  nestingFactor: 0.12,
  gravity: 0.22,
  gravityRangeCompound: 1.5,
  gravityCompound: 1.0,
  numIter: 2800,
  tile: true,
  tilingPaddingVertical: 52,
  tilingPaddingHorizontal: 52,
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
console.log(`Precomputed frozen coordinates for ${dataset.nodes.length} words -> ${outputPath}`)

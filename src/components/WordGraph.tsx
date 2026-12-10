import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react'
import cytoscape, { type Core, type ElementDefinition, type StylesheetStyle } from 'cytoscape'
import fcose from 'cytoscape-fcose'
import type { ThemeMode, VocabDataset, VocabNode } from '../types/vocab'
import { computeInitialSeedPositions } from '../utils/initialPositions'

let fcoseRegistered = false
if (!fcoseRegistered) {
  cytoscape.use(fcose)
  fcoseRegistered = true
}

export interface WordGraphHandle {
  focusNode: (nodeId: string) => void
  focusGroup: (groupId: string | null) => void
  zoomIn: () => void
  zoomOut: () => void
  fitAll: () => void
  relayout: () => void
}

interface WordGraphProps {
  dataset: VocabDataset
  selectedNodeId: string | null
  activeGroupId: string | null
  showMeaning: boolean
  showGroupBoxes: boolean
  theme: ThemeMode
  onSelectNode: (node: VocabNode | null) => void
  onSelectGroup?: (groupId: string) => void
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '')
  const bigint = parseInt(clean, 16)
  const r = (bigint >> 16) & 255
  const g = (bigint >> 8) & 255
  const b = bigint & 255
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

function buildStyles(theme: ThemeMode, showMeaning: boolean, showGroupBoxes: boolean): StylesheetStyle[] {
  const isDark = theme === 'dark'
  const textPrimary = isDark ? '#F1F5F9' : '#0F172A'
  const textCenter = '#FFFFFF'
  const nodeBg = isDark ? '#111827' : '#FFFFFF'
  const groupTextColor = isDark ? '#CBD5E1' : '#334155'

  return [
    // Compound group container
    {
      selector: 'node[nodeType = "group"]',
      style: {
        shape: 'round-rectangle',
        'background-color': showGroupBoxes ? 'data(bgTint)' : 'rgba(0,0,0,0)',
        'background-opacity': showGroupBoxes ? 1 : 0,
        'border-width': showGroupBoxes ? 1.5 : 0,
        'border-color': 'data(borderTint)',
        'border-style': 'dashed',
        padding: '28px',
        label: showGroupBoxes ? 'data(groupTitle)' : '',
        'text-valign': 'top',
        'text-halign': 'center',
        'text-margin-y': -10,
        color: groupTextColor,
        'font-size': 13,
        'font-weight': 700,
        'text-background-color': isDark ? '#0B1120' : '#F8FAFC',
        'text-background-opacity': showGroupBoxes ? 0.85 : 0,
        'text-background-padding': '4px',
        'text-background-shape': 'roundrectangle',
        'min-zoomed-font-size': 4,
      },
    },

    // Regular word nodes
    {
      selector: 'node[nodeType = "word"]',
      style: {
        shape: 'round-rectangle',
        width: 'label',
        height: 'label',
        padding: showMeaning ? '6px' : '5px',
        'background-color': nodeBg,
        'border-width': 1.5,
        'border-color': 'data(color)',
        label: showMeaning ? 'data(bilingualLabel)' : 'data(word)',
        color: textPrimary,
        'font-size': 11,
        'font-weight': 500,
        'text-valign': 'center',
        'text-halign': 'center',
        'text-wrap': 'wrap',
        'text-max-width': '110px',
        'min-zoomed-font-size': 7,
        'transition-property': 'opacity, border-width, background-color',
        'transition-duration': 180,
      },
    },

    // Center hub word nodes
    {
      selector: 'node[nodeType = "center"]',
      style: {
        shape: 'round-rectangle',
        width: 'label',
        height: 'label',
        padding: '10px',
        'background-color': 'data(color)',
        'border-width': 3,
        'border-color': isDark ? '#FFFFFF' : '#0F172A',
        'border-opacity': 0.85,
        label: showMeaning ? 'data(bilingualLabel)' : 'data(word)',
        color: textCenter,
        'font-size': 15,
        'font-weight': 800,
        'text-valign': 'center',
        'text-halign': 'center',
        'text-wrap': 'wrap',
        'text-max-width': '130px',
        'min-zoomed-font-size': 0,
        'z-index': 20,
        'transition-property': 'opacity, border-width',
        'transition-duration': 180,
      },
    },

    // Edges radiating from center words
    {
      selector: 'edge',
      style: {
        width: 1.1,
        'line-color': 'data(color)',
        'line-opacity': isDark ? 0.28 : 0.32,
        'curve-style': 'straight',
        'transition-property': 'line-opacity, width',
        'transition-duration': 180,
      },
    },

    // Highlighted state
    {
      selector: 'node.highlighted',
      style: {
        opacity: 1,
        'border-width': 2.5,
        'z-index': 30,
      },
    },
    {
      selector: 'node.selected-focus',
      style: {
        opacity: 1,
        'border-width': 3.5,
        'border-color': isDark ? '#FACC15' : '#D97706',
        'z-index': 40,
      },
    },
    {
      selector: 'edge.highlighted',
      style: {
        width: 2.2,
        'line-opacity': 0.9,
        'z-index': 25,
      },
    },

    // Dimmed state
    {
      selector: 'node.dimmed',
      style: {
        opacity: 0.14,
      },
    },
    {
      selector: 'edge.dimmed',
      style: {
        'line-opacity': 0.04,
      },
    },
    {
      selector: 'node[nodeType = "group"].dimmed',
      style: {
        opacity: 0.2,
      },
    },
  ]
}

function buildElements(dataset: VocabDataset, theme: ThemeMode): ElementDefinition[] {
  const isDark = theme === 'dark'
  const groupColorMap = new Map<string, string>()
  const elements: ElementDefinition[] = []

  // Group compound parent nodes
  for (const g of dataset.groups) {
    groupColorMap.set(g.id, g.color)
    elements.push({
      data: {
        id: g.id,
        nodeType: 'group',
        groupId: g.id,
        groupTitle: `${g.name} · ${g.wordCount}`,
        color: g.color,
        bgTint: hexToRgba(g.color, isDark ? 0.07 : 0.06),
        borderTint: hexToRgba(g.color, isDark ? 0.35 : 0.4),
      },
    })
  }

  const hasPresetCoords =
    dataset.nodes.length > 0 &&
    dataset.nodes.every((n) => typeof n.x === 'number' && typeof n.y === 'number')
  const seedPositions = hasPresetCoords ? null : computeInitialSeedPositions(dataset)

  // Word nodes
  for (const n of dataset.nodes) {
    const color = groupColorMap.get(n.groupId) ?? '#6366F1'
    const shortMeaning = n.meaning.split('；')[0]
    const def: ElementDefinition = {
      data: {
        id: n.id,
        parent: n.groupId,
        nodeType: n.isCenter ? 'center' : 'word',
        word: n.word,
        meaning: n.meaning,
        bilingualLabel: `${n.word}\n${shortMeaning}`,
        groupId: n.groupId,
        isCenter: n.isCenter,
        color,
      },
    }
    if (typeof n.x === 'number' && typeof n.y === 'number') {
      def.position = { x: n.x, y: n.y }
    } else {
      const seed = seedPositions?.get(n.id)
      if (seed) def.position = seed
    }
    elements.push(def)
  }

  // Edges
  for (const e of dataset.edges) {
    const color = groupColorMap.get(e.groupId) ?? '#64748B'
    elements.push({
      data: {
        id: e.id,
        source: e.source,
        target: e.target,
        groupId: e.groupId,
        relation: e.relation,
        color,
      },
    })
  }

  return elements
}

function getLayoutOptions(dataset: VocabDataset) {
  const hasPresetCoords =
    dataset.nodes.length > 0 &&
    dataset.nodes.every((n) => typeof n.x === 'number' && typeof n.y === 'number')

  if (hasPresetCoords) {
    return {
      name: 'preset',
      fit: true,
      padding: 40,
    }
  }

  return {
    name: 'fcose',
    quality: 'proof',
    randomize: true,
    animate: false,
    fit: true,
    padding: 48,
    nodeDimensionsIncludeLabels: true,
    packComponents: true,
    nodeRepulsion: () => 5200,
    idealEdgeLength: () => 95,
    edgeElasticity: () => 0.45,
    nestingFactor: 0.12,
    gravity: 0.25,
    gravityRangeCompound: 1.5,
    gravityCompound: 1.0,
    numIter: 2200,
    tile: true,
    tilingPaddingVertical: 32,
    tilingPaddingHorizontal: 32,
  } as cytoscape.LayoutOptions
}

export const WordGraph = forwardRef<WordGraphHandle, WordGraphProps>(function WordGraph(
  {
    dataset,
    selectedNodeId,
    activeGroupId,
    showMeaning,
    showGroupBoxes,
    theme,
    onSelectNode,
    onSelectGroup,
  },
  ref
) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const cyRef = useRef<Core | null>(null)
  const nodeMapRef = useRef<Map<string, VocabNode>>(new Map())
  const callbacksRef = useRef({ onSelectNode, onSelectGroup })
  callbacksRef.current = { onSelectNode, onSelectGroup }

  // Keep fast lookup map
  useEffect(() => {
    const map = new Map<string, VocabNode>()
    for (const n of dataset.nodes) {
      map.set(n.id, n)
    }
    nodeMapRef.current = map
  }, [dataset])

  // Initialize Cytoscape once per dataset
  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    const cy = cytoscape({
      container,
      elements: buildElements(dataset, theme),
      style: buildStyles(theme, showMeaning, showGroupBoxes),
      layout: getLayoutOptions(dataset),
      minZoom: 0.18,
      maxZoom: 3.5,
      wheelSensitivity: 0.25,
      // Auto-enable texture caching when dataset scales past 800 nodes (for 6000+ words on mobile)
      textureOnViewport: dataset.nodes.length > 800,
      hideEdgesOnViewport: dataset.nodes.length > 2500,
      pixelRatio: 'auto',
    })

    cy.on('tap', 'node', (evt) => {
      const target = evt.target
      const nodeType = target.data('nodeType')
      if (nodeType === 'group') {
        const gId = target.data('groupId') as string
        callbacksRef.current.onSelectGroup?.(gId)
        return
      }
      const id = target.id()
      const wordNode = nodeMapRef.current.get(id) ?? null
      callbacksRef.current.onSelectNode(wordNode)
    })

    cy.on('tap', (evt) => {
      if (evt.target === cy) {
        callbacksRef.current.onSelectNode(null)
      }
    })

    cyRef.current = cy

    return () => {
      cy.destroy()
      cyRef.current = null
    }
    // Re-init only when dataset itself changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dataset])

  // Update visual styles dynamically when theme/toggles change (no re-layout!)
  useEffect(() => {
    const cy = cyRef.current
    if (!cy) return
    const isDark = theme === 'dark'
    cy.batch(() => {
      cy.nodes('node[nodeType = "group"]').forEach((gNode) => {
        const color = gNode.data('color') as string
        gNode.data('bgTint', hexToRgba(color, isDark ? 0.07 : 0.06))
        gNode.data('borderTint', hexToRgba(color, isDark ? 0.35 : 0.4))
      })
      cy.style(buildStyles(theme, showMeaning, showGroupBoxes))
    })
  }, [theme, showMeaning, showGroupBoxes])

  // Apply selection & group highlighting
  useEffect(() => {
    const cy = cyRef.current
    if (!cy) return

    cy.batch(() => {
      cy.elements().removeClass('highlighted dimmed selected-focus')

      if (selectedNodeId) {
        const target = cy.getElementById(selectedNodeId)
        if (target.length > 0) {
          const isCenter = Boolean(target.data('isCenter'))
          const groupId = target.data('groupId') as string
          const related = isCenter
            ? target.closedNeighborhood().union(cy.getElementById(groupId))
            : target.closedNeighborhood().union(cy.getElementById(groupId))

          cy.elements().addClass('dimmed')
          related.removeClass('dimmed').addClass('highlighted')
          target.addClass('selected-focus')
          return
        }
      }

      if (activeGroupId) {
        const groupNodes = cy.elements(`[groupId = "${activeGroupId}"]`)
        const groupBox = cy.getElementById(activeGroupId)
        const active = groupNodes.union(groupBox)
        cy.elements().addClass('dimmed')
        active.removeClass('dimmed').addClass('highlighted')
      }
    })
  }, [selectedNodeId, activeGroupId])

  useImperativeHandle(
    ref,
    () => ({
      focusNode(nodeId: string) {
        const cy = cyRef.current
        if (!cy) return
        const node = cy.getElementById(nodeId)
        if (node.length === 0) return
        cy.stop(true)
        cy.animate(
          {
            center: { eles: node },
            zoom: Math.max(cy.zoom(), 1.25),
          },
          { duration: 360, easing: 'ease-out-cubic' }
        )
      },
      focusGroup(groupId: string | null) {
        const cy = cyRef.current
        if (!cy) return
        cy.stop(true)
        if (!groupId) {
          cy.animate({ fit: { eles: cy.elements(), padding: 48 } }, { duration: 400, easing: 'ease-out-cubic' })
          return
        }
        const eles = cy.elements(`[groupId = "${groupId}"]`)
        if (eles.length === 0) return
        cy.animate({ fit: { eles, padding: 64 } }, { duration: 420, easing: 'ease-out-cubic' })
      },
      zoomIn() {
        const cy = cyRef.current
        if (!cy) return
        cy.animate(
          { zoom: { level: Math.min(cy.zoom() * 1.35, cy.maxZoom()), renderedPosition: { x: cy.width() / 2, y: cy.height() / 2 } } },
          { duration: 200 }
        )
      },
      zoomOut() {
        const cy = cyRef.current
        if (!cy) return
        cy.animate(
          { zoom: { level: Math.max(cy.zoom() / 1.35, cy.minZoom()), renderedPosition: { x: cy.width() / 2, y: cy.height() / 2 } } },
          { duration: 200 }
        )
      },
      fitAll() {
        const cy = cyRef.current
        if (!cy) return
        cy.animate({ fit: { eles: cy.elements(), padding: 44 } }, { duration: 360, easing: 'ease-out-cubic' })
      },
      relayout() {
        const cy = cyRef.current
        if (!cy) return
        const layout = cy.layout({
          ...getLayoutOptions(dataset),
          animate: true,
          animationDuration: 500,
        } as cytoscape.LayoutOptions)
        layout.run()
      },
    }),
    [dataset]
  )

  return (
    <div
      ref={containerRef}
      className="w-full h-full touch-none select-none cursor-grab active:cursor-grabbing"
      aria-label="英语单词知识图谱画布"
    />
  )
})

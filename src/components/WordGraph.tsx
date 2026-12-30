import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react'
import cytoscape, { type Core, type ElementDefinition, type StylesheetStyle } from 'cytoscape'
import { getThemeConfig, resolveGroupColor } from '../constants/themes'
import type { WordProgressMap } from '../types/progress'
import type { ThemeMode, VocabDataset, VocabNode } from '../types/vocab'
import { computeInitialSeedPositions, computeNodeBoxSize } from '../utils/initialPositions'

let fcoseRegistered = false
async function ensureFcoseRegistered(): Promise<void> {
  if (fcoseRegistered) return
  const { default: fcose } = await import('cytoscape-fcose')
  if (!fcoseRegistered) {
    cytoscape.use(fcose)
    fcoseRegistered = true
  }
}

export interface WordGraphHandle {
  resize: () => void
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
  progressMap: WordProgressMap
  filterNewOnly?: boolean
  onSelectNode: (node: VocabNode | null) => void
  onSelectGroup?: (groupId: string) => void
}

function parseHex(hex: string): [number, number, number] {
  const clean = hex.replace('#', '')
  const bigint = parseInt(clean, 16)
  return [(bigint >> 16) & 255, (bigint >> 8) & 255, bigint & 255]
}

function hexToRgba(hex: string, alpha: number): string {
  const [r, g, b] = parseHex(hex)
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

function mixHex(baseHex: string, accentHex: string, ratio: number): string {
  const [br, bg, bb] = parseHex(baseHex)
  const [ar, ag, ab] = parseHex(accentHex)
  const r = Math.round(br + (ar - br) * ratio)
  const g = Math.round(bg + (ag - bg) * ratio)
  const b = Math.round(bb + (ab - bb) * ratio)
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`
}

function computeVisualPalette(groupId: string, baseColor: string, theme: ThemeMode) {
  const cfg = getThemeConfig(theme)
  const gCfg = cfg.graph
  const accent = resolveGroupColor(groupId, baseColor, theme)

  // Rule 1: Regular word nodes stay completely neutral; only hubs, group frames & active states carry color
  const nodeBg = gCfg.baseNodeHex
  const nodeBorder = gCfg.baseBorderHex

  const centerBg = accent
  const centerBorder = cfg.isDark
    ? mixHex('#FFFFFF', accent, 0.72)
    : mixHex('#0F172A', accent, 0.85)
  const centerText = gCfg.centerText

  const highlightBg = mixHex(nodeBg, accent, cfg.isDark ? 0.28 : 0.14)
  const highlightBorder = accent
  const focusRingBorder = cfg.isDark ? '#F8FAFC' : '#0F172A'

  return {
    accent,
    nodeBg,
    nodeBorder,
    nodeText: gCfg.nodeText,
    centerBg,
    centerBorder,
    centerText,
    highlightBg,
    highlightBorder,
    focusRingBorder,
    groupBg: hexToRgba(accent, gCfg.groupBgAlpha),
    groupBorder: hexToRgba(accent, gCfg.groupBorderAlpha),
    groupLabel: accent,
    edgeColor: gCfg.edgeNeutral,
  }
}

const GRAPH_FONT_FAMILY =
  '"Inter", "PingFang SC", "Segoe UI", "Hiragino Sans GB", "Microsoft YaHei UI", sans-serif'

function buildStyles(theme: ThemeMode, showMeaning: boolean, showGroupBoxes: boolean): StylesheetStyle[] {
  const cfg = getThemeConfig(theme)
  const gCfg = cfg.graph

  return [
    {
      selector: 'node[nodeType = "group"]',
      style: {
        shape: 'round-rectangle',
        'background-color': showGroupBoxes ? 'data(groupBg)' : 'rgba(0,0,0,0)',
        'background-opacity': showGroupBoxes ? 1 : 0,
        'border-width': showGroupBoxes ? 1 : 0,
        'border-color': 'data(groupBorder)',
        'border-style': 'solid',
        padding: '30px',
        label: showGroupBoxes ? 'data(groupTitle)' : '',
        'text-valign': 'top',
        'text-halign': 'center',
        'text-margin-y': -11,
        color: 'data(groupLabel)',
        'font-family': GRAPH_FONT_FAMILY,
        'font-size': 12,
        'font-weight': 700,
        'text-background-color': gCfg.groupLabelBg,
        'text-background-opacity': showGroupBoxes ? 0.96 : 0,
        'text-background-padding': '6px',
        'text-background-shape': 'roundrectangle',
        'min-zoomed-font-size': 4,
      },
    },
    {
      selector: 'node[nodeType = "word"]',
      style: {
        shape: 'round-rectangle',
        width: 'data(boxW)',
        height: 'data(boxH)',
        padding: '0px',
        'background-color': 'data(nodeBg)',
        'border-width': 1,
        'border-color': 'data(nodeBorder)',
        label: showMeaning ? 'data(bilingualLabel)' : 'data(word)',
        color: 'data(nodeText)',
        'font-family': GRAPH_FONT_FAMILY,
        'font-size': 11,
        'font-weight': 500,
        'line-height': 1.22,
        'text-valign': 'center',
        'text-halign': 'center',
        'text-wrap': 'wrap',
        'text-max-width': 'data(textMaxW)',
        'min-zoomed-font-size': 7,
        'transition-property': 'opacity, background-color, border-width, border-color, color, underlay-opacity',
        'transition-duration': 180,
      },
    },
    {
      selector: 'node[nodeType = "center"]',
      style: {
        shape: 'round-rectangle',
        width: 'data(boxW)',
        height: 'data(boxH)',
        padding: '0px',
        'background-color': 'data(centerBg)',
        'border-width': 1,
        'border-color': 'data(centerBorder)',
        'underlay-color': 'data(accent)',
        'underlay-padding': gCfg.underlayPadding,
        'underlay-opacity': gCfg.underlayOpacity,
        'underlay-shape': 'round-rectangle',
        label: showMeaning ? 'data(bilingualLabel)' : 'data(word)',
        color: 'data(centerText)',
        'font-family': GRAPH_FONT_FAMILY,
        'font-size': 13.5,
        'font-weight': 700,
        'line-height': 1.2,
        'text-valign': 'center',
        'text-halign': 'center',
        'text-wrap': 'wrap',
        'text-max-width': 'data(textMaxW)',
        'min-zoomed-font-size': 0,
        'z-index': 20,
        'transition-property': 'opacity, background-color, border-width, border-color, underlay-opacity',
        'transition-duration': 180,
      },
    },
    {
      selector: 'edge',
      style: {
        width: 1,
        'line-color': 'data(edgeColor)',
        'line-opacity': gCfg.edgeOpacity,
        'curve-style': 'straight',
        'transition-property': 'line-opacity, line-color, width',
        'transition-duration': 180,
      },
    },
    {
      selector: 'node[nodeType = "word"].progress-known',
      style: {
        'border-color': cfg.isDark ? '#22C55E' : '#16A34A',
        'border-width': 1.5,
      },
    },
    {
      selector: 'node[nodeType = "word"].progress-new',
      style: {
        'background-color': cfg.isDark ? '#2A2112' : '#FFFBEB',
        'border-color': cfg.isDark ? '#F59E0B' : '#D97706',
        'border-width': 1.8,
      },
    },
    {
      selector: 'node[nodeType = "center"].progress-new',
      style: {
        'border-width': 2.2,
        'border-color': cfg.isDark ? '#FBBF24' : '#B45309',
      },
    },
    {
      selector: 'node.hovered',
      style: {
        'border-width': 1.75,
        'border-color': 'data(accent)',
        'underlay-color': 'data(accent)',
        'underlay-padding': '4px',
        'underlay-opacity': cfg.isDark ? 0.2 : 0.12,
        'underlay-shape': 'round-rectangle',
        'z-index': 35,
      },
    },
    {
      selector: 'node[nodeType = "word"].highlighted',
      style: {
        opacity: 1,
        'background-color': 'data(highlightBg)',
        'border-width': 1.5,
        'border-color': 'data(highlightBorder)',
        'z-index': 30,
      },
    },
    {
      selector: 'node[nodeType = "center"].highlighted',
      style: {
        opacity: 1,
        'z-index': 30,
      },
    },
    {
      selector: 'node[nodeType = "word"].selected-focus',
      style: {
        opacity: 1,
        'background-color': 'data(accent)',
        color: 'data(centerText)',
        'font-weight': 700,
        'border-width': 2.5,
        'border-color': 'data(centerBorder)',
        'underlay-color': 'data(accent)',
        'underlay-padding': '7px',
        'underlay-opacity': cfg.isDark ? 0.34 : 0.24,
        'underlay-shape': 'round-rectangle',
        'z-index': 45,
      },
    },
    {
      selector: 'node[nodeType = "center"].selected-focus',
      style: {
        opacity: 1,
        'border-width': 2.5,
        'border-color': 'data(focusRingBorder)',
        'underlay-color': 'data(accent)',
        'underlay-padding': '8px',
        'underlay-opacity': cfg.isDark ? 0.36 : 0.26,
        'underlay-shape': 'round-rectangle',
        'z-index': 45,
      },
    },
    {
      selector: 'edge.highlighted',
      style: {
        width: 2,
        'line-color': 'data(accent)',
        'line-opacity': 0.9,
        'z-index': 25,
      },
    },
    {
      selector: 'node.dimmed',
      style: {
        opacity: gCfg.dimNodeOpacity,
      },
    },
    {
      selector: 'edge.dimmed',
      style: {
        'line-opacity': 0.05,
      },
    },
    {
      selector: 'node[nodeType = "group"].dimmed',
      style: {
        opacity: 0.22,
      },
    },
  ]
}

function buildElements(dataset: VocabDataset, theme: ThemeMode): ElementDefinition[] {
  const groupColorMap = new Map<string, string>()
  const elements: ElementDefinition[] = []

  for (const g of dataset.groups) {
    groupColorMap.set(g.id, g.color)
    const p = computeVisualPalette(g.id, g.color, theme)
    elements.push({
      data: {
        id: g.id,
        nodeType: 'group',
        groupId: g.id,
        groupTitle: g.nameEn ? `${g.nameEn} · ${g.name}` : g.name,
        baseColor: g.color,
        accent: p.accent,
        groupBg: p.groupBg,
        groupBorder: p.groupBorder,
        groupLabel: p.groupLabel,
      },
    })
  }

  const hasPresetCoords =
    dataset.nodes.length > 0 &&
    dataset.nodes.every((n) => typeof n.x === 'number' && typeof n.y === 'number')
  const seedPositions = hasPresetCoords ? null : computeInitialSeedPositions(dataset)

  const nodeGroupMap = new Map<string, string>()

  for (const n of dataset.nodes) {
    nodeGroupMap.set(n.id, n.groupId)
    const baseColor = groupColorMap.get(n.groupId) ?? '#818CF8'
    const p = computeVisualPalette(n.groupId, baseColor, theme)
    const { shortMeaning, boxW, boxH, textMaxW } = computeNodeBoxSize(n)
    const def: ElementDefinition = {
      data: {
        id: n.id,
        parent: n.groupId,
        nodeType: n.isCenter ? 'center' : 'word',
        word: n.word,
        meaning: n.meaning,
        bilingualLabel: `${n.word}\n${shortMeaning}`,
        boxW,
        boxH,
        textMaxW: `${textMaxW}px`,
        groupId: n.groupId,
        isCenter: n.isCenter,
        baseColor,
        accent: p.accent,
        nodeBg: p.nodeBg,
        nodeBorder: p.nodeBorder,
        nodeText: p.nodeText,
        centerBg: p.centerBg,
        centerBorder: p.centerBorder,
        centerText: p.centerText,
        highlightBg: p.highlightBg,
        highlightBorder: p.highlightBorder,
        focusRingBorder: p.focusRingBorder,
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

  for (const e of dataset.edges) {
    const edgeGroupId = e.groupId || nodeGroupMap.get(e.source) || nodeGroupMap.get(e.target) || ''
    const baseColor = groupColorMap.get(edgeGroupId) ?? '#94A3B8'
    const p = computeVisualPalette(edgeGroupId, baseColor, theme)
    elements.push({
      data: {
        id: e.id,
        source: e.source,
        target: e.target,
        groupId: edgeGroupId,
        relation: e.relation || 'topic',
        baseColor,
        accent: p.accent,
        edgeColor: p.edgeColor,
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
      fit: false,
    }
  }

  return {
    name: 'fcose',
    quality: 'proof',
    randomize: true,
    animate: false,
    fit: true,
    padding: 52,
    nodeDimensionsIncludeLabels: true,
    packComponents: true,
    nodeRepulsion: () => 5600,
    idealEdgeLength: () => 98,
    edgeElasticity: () => 0.45,
    nestingFactor: 0.12,
    gravity: 0.24,
    gravityRangeCompound: 1.5,
    gravityCompound: 1.0,
    numIter: 2200,
    tile: true,
    tilingPaddingVertical: 36,
    tilingPaddingHorizontal: 36,
  } as cytoscape.LayoutOptions
}

function getSafeViewportBounds(cy: Core, reserveRightPanel = false) {
  const w = cy.width()
  const h = cy.height()
  const isDesktop = w >= 768

  // Measure actual bottom edge of the floating GroupFilterBar (handles 1-row or 2-row wrap dynamically)
  let measuredTop = isDesktop ? 130 : 120
  if (typeof document !== 'undefined') {
    const navEl = document.querySelector('nav[aria-label="主题分组筛选"]')
    if (navEl) {
      const rect = navEl.getBoundingClientRect()
      if (rect.bottom > 0) {
        measuredTop = Math.ceil(rect.bottom) + 22
      }
    }
  }

  const topInset = Math.min(measuredTop, Math.round(h * 0.38))
  const leftInset = isDesktop ? 76 : 16
  const rightInset = reserveRightPanel && isDesktop ? 348 : isDesktop ? 24 : 16
  const bottomInset = reserveRightPanel && !isDesktop ? Math.round(h * 0.52) : isDesktop ? 40 : 24

  const availW = Math.max(w - leftInset - rightInset, 180)
  const availH = Math.max(h - topInset - bottomInset, 140)
  return {
    leftInset,
    topInset,
    availW,
    availH,
    centerX: leftInset + availW / 2,
    centerY: topInset + availH / 2,
  }
}

function fitElementsInSafeArea(
  cy: Core,
  eles: cytoscape.CollectionReturnValue,
  options: { animate?: boolean; duration?: number; padding?: number; maxZoom?: number; reserveRightPanel?: boolean } = {}
) {
  if (eles.length === 0) return
  const { animate = true, duration = 380, padding = 28, maxZoom = 1.6, reserveRightPanel = false } = options
  cy.resize()
  if (cy.width() <= 0 || cy.height() <= 0) return

  const bounds = getSafeViewportBounds(cy, reserveRightPanel)
  const bb = eles.boundingBox({ includeLabels: true })
  if (bb.w <= 0 || bb.h <= 0) return

  const innerW = Math.max(bounds.availW - padding * 2, 120)
  const innerH = Math.max(bounds.availH - padding * 2, 100)
  const fitZoom = Math.min(innerW / bb.w, innerH / bb.h)
  const targetZoom = Math.min(Math.max(fitZoom, cy.minZoom()), maxZoom)

  const bbCenterX = (bb.x1 + bb.x2) / 2
  const bbCenterY = (bb.y1 + bb.y2) / 2
  const targetPan = {
    x: bounds.centerX - bbCenterX * targetZoom,
    y: bounds.centerY - bbCenterY * targetZoom,
  }

  cy.stop(true)
  if (animate) {
    cy.animate(
      { zoom: targetZoom, pan: targetPan },
      { duration, easing: 'ease-out-cubic' }
    )
  } else {
    cy.viewport({ zoom: targetZoom, pan: targetPan })
  }
}

export const WordGraph = forwardRef<WordGraphHandle, WordGraphProps>(function WordGraph(
  {
    dataset,
    selectedNodeId,
    activeGroupId,
    showMeaning,
    showGroupBoxes,
    theme,
    progressMap,
    filterNewOnly = false,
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
  const activeGroupIdRef = useRef(activeGroupId)
  activeGroupIdRef.current = activeGroupId
  const selectedNodeIdRef = useRef(selectedNodeId)
  selectedNodeIdRef.current = selectedNodeId
  const needsInitialFitRef = useRef(true)
  const fitInitialRef = useRef<(() => void) | null>(null)
  const lastAppliedStyleRef = useRef<{
    cy: Core
    theme: ThemeMode
    showMeaning: boolean
    showGroupBoxes: boolean
  } | null>(null)

  useEffect(() => {
    const map = new Map<string, VocabNode>()
    for (const n of dataset.nodes) {
      map.set(n.id, n)
    }
    nodeMapRef.current = map
  }, [dataset])

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    const hasPresetCoords =
      dataset.nodes.length > 0 &&
      dataset.nodes.every((n) => typeof n.x === 'number' && typeof n.y === 'number')

    const cy = cytoscape({
      container,
      elements: buildElements(dataset, theme),
      style: buildStyles(theme, showMeaning, showGroupBoxes),
      layout: { name: 'preset', fit: false },
      minZoom: 0.06,
      maxZoom: 4,
      wheelSensitivity: 2.0,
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

    cy.on('mouseover', 'node[nodeType != "group"]', (evt) => {
      evt.target.addClass('hovered')
      container.style.cursor = 'pointer'
    })

    cy.on('mouseout', 'node[nodeType != "group"]', (evt) => {
      evt.target.removeClass('hovered')
      container.style.cursor = ''
    })

    cy.on('tap', (evt) => {
      if (evt.target === cy) {
        callbacksRef.current.onSelectNode(null)
      }
    })

    cyRef.current = cy
    lastAppliedStyleRef.current = { cy, theme, showMeaning, showGroupBoxes }

    needsInitialFitRef.current = true

    // Fit initial target (first active group if set, otherwise full graph) inside the safe area
    let cancelled = false
    let initRaf2 = 0
    const fitInitial = () => {
      if (cancelled || !cyRef.current) return
      if (container.clientWidth === 0 || container.clientHeight === 0) {
        // Container is hidden (e.g. initialized while Essay tab was active); defer until visible
        needsInitialFitRef.current = true
        return
      }
      needsInitialFitRef.current = false
      if (selectedNodeIdRef.current) return
      const initGroup = activeGroupIdRef.current
      if (initGroup) {
        const eles = cyRef.current
          .elements(`[groupId = "${initGroup}"]`)
          .union(cyRef.current.getElementById(initGroup))
        if (eles.length > 0) {
          fitElementsInSafeArea(cyRef.current, eles, { animate: false, padding: 32, maxZoom: 1.5 })
          return
        }
      }
      fitElementsInSafeArea(cyRef.current, cyRef.current.elements(), { animate: false, padding: 20 })
    }
    fitInitialRef.current = fitInitial

    const initRaf1 = requestAnimationFrame(() => {
      initRaf2 = requestAnimationFrame(() => {
        if (!hasPresetCoords) {
          void ensureFcoseRegistered().then(() => {
            if (cancelled || !cyRef.current) return
            const layout = cyRef.current.layout({
              ...getLayoutOptions(dataset),
              stop: fitInitial,
            } as cytoscape.LayoutOptions)
            layout.run()
          })
          return
        }
        fitInitial()
      })
    })

    // Auto-resize canvas when browser window resizes or mobile orientation changes
    let resizeRaf = 0
    let resizeObserver: ResizeObserver | null = null
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => {
        if (cancelled) return
        cancelAnimationFrame(resizeRaf)
        resizeRaf = requestAnimationFrame(() => {
          if (!cancelled && cyRef.current && container.clientWidth > 0 && container.clientHeight > 0) {
            cyRef.current.resize()
            if (needsInitialFitRef.current && !selectedNodeIdRef.current) {
              fitInitial()
            }
          }
        })
      })
      resizeObserver.observe(container)
    }

    // Repaint Canvas labels once web fonts (Inter) finish loading
    if (typeof document !== 'undefined' && 'fonts' in document) {
      document.fonts.ready.then(() => {
        if (!cancelled && cyRef.current) {
          cyRef.current.style().update()
        }
      })
    }

    return () => {
      cancelled = true
      fitInitialRef.current = null
      cancelAnimationFrame(initRaf1)
      cancelAnimationFrame(initRaf2)
      cancelAnimationFrame(resizeRaf)
      resizeObserver?.disconnect()
      cy.destroy()
      cyRef.current = null
      lastAppliedStyleRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dataset])

  // Seamless live theme & toggle update without re-running layout (skip redundant initial mount pass)
  useEffect(() => {
    const cy = cyRef.current
    if (!cy) return
    const prev = lastAppliedStyleRef.current
    if (
      prev &&
      prev.cy === cy &&
      prev.theme === theme &&
      prev.showMeaning === showMeaning &&
      prev.showGroupBoxes === showGroupBoxes
    ) {
      return
    }
    lastAppliedStyleRef.current = { cy, theme, showMeaning, showGroupBoxes }
    cy.batch(() => {
      cy.nodes('node[nodeType = "group"]').forEach((gNode) => {
        const gId = gNode.data('groupId') as string
        const baseColor = gNode.data('baseColor') as string
        const p = computeVisualPalette(gId, baseColor, theme)
        gNode.data('accent', p.accent)
        gNode.data('groupBg', p.groupBg)
        gNode.data('groupBorder', p.groupBorder)
        gNode.data('groupLabel', p.groupLabel)
      })
      cy.nodes('node[nodeType != "group"]').forEach((wNode) => {
        const gId = wNode.data('groupId') as string
        const baseColor = wNode.data('baseColor') as string
        const p = computeVisualPalette(gId, baseColor, theme)
        wNode.data('accent', p.accent)
        wNode.data('nodeBg', p.nodeBg)
        wNode.data('nodeBorder', p.nodeBorder)
        wNode.data('nodeText', p.nodeText)
        wNode.data('centerBg', p.centerBg)
        wNode.data('centerBorder', p.centerBorder)
        wNode.data('centerText', p.centerText)
        wNode.data('highlightBg', p.highlightBg)
        wNode.data('highlightBorder', p.highlightBorder)
        wNode.data('focusRingBorder', p.focusRingBorder)
      })
      cy.edges().forEach((edge) => {
        const gId = edge.data('groupId') as string
        const baseColor = edge.data('baseColor') as string
        const p = computeVisualPalette(gId, baseColor, theme)
        edge.data('accent', p.accent)
        edge.data('edgeColor', p.edgeColor)
      })
      cy.style(buildStyles(theme, showMeaning, showGroupBoxes))
    })
  }, [theme, showMeaning, showGroupBoxes])

  // 1) Update learning progress classes only when progressMap or dataset changes
  useEffect(() => {
    const cy = cyRef.current
    if (!cy) return

    cy.batch(() => {
      cy.nodes('node[nodeType != "group"]').forEach((n) => {
        const st = progressMap[n.id().toLowerCase()]?.status
        n.removeClass('progress-new progress-known')
        if (st === 'new') n.addClass('progress-new')
        else if (st === 'known') n.addClass('progress-known')
      })
    })
  }, [progressMap, dataset])

  const activeProgressForFilter = filterNewOnly ? progressMap : null

  // 2) Update highlight/dim classes without re-scanning progress classes on node selection
  useEffect(() => {
    const cy = cyRef.current
    if (!cy) return

    cy.batch(() => {
      cy.elements().removeClass('highlighted dimmed selected-focus')

      if (selectedNodeId) {
        const target = cy.getElementById(selectedNodeId)
        if (target.length > 0) {
          const groupId = target.data('groupId') as string
          const groupBox = cy.getElementById(groupId)
          const groupContent = cy.elements(
            `node[nodeType != "group"][groupId = "${groupId}"], edge[groupId = "${groupId}"]`
          )
          let related = target.closedNeighborhood().union(groupBox)

          if (target.data('isCenter')) {
            // Selecting a group hub illuminates the whole 1–3 level cluster of that group
            related = groupContent.union(groupBox)
          } else {
            // Trace shortest path back to the group center so 3-level chains (e.g. travel - area - village) stay lit
            const centerNode = groupContent
              .nodes()
              .toArray()
              .find((n) => Boolean(n.data('isCenter')))
            if (centerNode && centerNode.id() !== target.id()) {
              const pathToCenter = groupContent
                .dijkstra({ root: target, directed: false })
                .pathTo(centerNode)
              related = related.union(pathToCenter)
            }
          }

          cy.elements().addClass('dimmed')
          related.removeClass('dimmed').addClass('highlighted')
          target.addClass('selected-focus')
          return
        }
      }

      if (filterNewOnly) {
        const newNodes = cy.nodes('node[nodeType != "group"].progress-new')
        if (newNodes.length > 0) {
          cy.elements().addClass('dimmed')
          const parents = newNodes.parent()
          newNodes.union(parents).removeClass('dimmed')
          return
        }
      }

      if (activeGroupId) {
        const groupNodes = cy.elements(`[groupId = "${activeGroupId}"]`)
        const groupBox = cy.getElementById(activeGroupId)
        const active = groupNodes.union(groupBox)
        cy.elements().addClass('dimmed')
        active.removeClass('dimmed')
      }
    })
  }, [selectedNodeId, activeGroupId, filterNewOnly, activeProgressForFilter, dataset])

  useImperativeHandle(
    ref,
    () => ({
      resize() {
        const cy = cyRef.current
        const container = containerRef.current
        if (!cy || !container) return
        if (container.clientWidth === 0 || container.clientHeight === 0) return
        cy.resize()
        if (needsInitialFitRef.current && !selectedNodeIdRef.current) {
          fitInitialRef.current?.()
        }
      },
      focusNode(nodeId: string) {
        const cy = cyRef.current
        if (!cy) return
        const node = cy.getElementById(nodeId)
        if (node.length === 0) return
        cy.resize()
        if (cy.width() <= 0 || cy.height() <= 0) return
        needsInitialFitRef.current = false
        cy.stop(true)

        const bounds = getSafeViewportBounds(cy, true)

        // Frame the selected word together with its connected center word (when it's a leaf word)
        const isCenter = Boolean(node.data('isCenter'))
        const frameEles = isCenter ? node : node.closedNeighborhood('node')
        const bb = frameEles.boundingBox({ includeLabels: true })

        const padW = bb.w + 140
        const padH = bb.h + 140
        const fitZoom = Math.min(bounds.availW / Math.max(padW, 1), bounds.availH / Math.max(padH, 1))
        const targetZoom = Math.min(Math.max(fitZoom, 0.72), 1.25)

        const centerX = (bb.x1 + bb.x2) / 2
        const centerY = (bb.y1 + bb.y2) / 2
        const targetPan = {
          x: bounds.centerX - centerX * targetZoom,
          y: bounds.centerY - centerY * targetZoom,
        }

        cy.animate(
          {
            zoom: targetZoom,
            pan: targetPan,
          },
          { duration: 420, easing: 'ease-out-cubic' }
        )
      },
      focusGroup(groupId: string | null) {
        const cy = cyRef.current
        if (!cy) return
        needsInitialFitRef.current = false
        if (!groupId) {
          fitElementsInSafeArea(cy, cy.elements(), { animate: true, duration: 400, padding: 20 })
          return
        }
        const eles = cy.elements(`[groupId = "${groupId}"]`).union(cy.getElementById(groupId))
        if (eles.length === 0) return
        fitElementsInSafeArea(cy, eles, { animate: true, duration: 420, padding: 32, maxZoom: 1.5 })
      },
      zoomIn() {
        const cy = cyRef.current
        if (!cy) return
        cy.animate(
          { zoom: { level: Math.min(cy.zoom() * 1.45, cy.maxZoom()), renderedPosition: { x: cy.width() / 2, y: cy.height() / 2 } } },
          { duration: 180 }
        )
      },
      zoomOut() {
        const cy = cyRef.current
        if (!cy) return
        cy.animate(
          { zoom: { level: Math.max(cy.zoom() / 1.45, cy.minZoom()), renderedPosition: { x: cy.width() / 2, y: cy.height() / 2 } } },
          { duration: 180 }
        )
      },
      fitAll() {
        const cy = cyRef.current
        if (!cy) return
        needsInitialFitRef.current = false
        fitElementsInSafeArea(cy, cy.elements(), { animate: true, duration: 360, padding: 20 })
      },
      relayout() {
        const cy = cyRef.current
        if (!cy) return
        const hasPresetCoords =
          dataset.nodes.length > 0 &&
          dataset.nodes.every((n) => typeof n.x === 'number' && typeof n.y === 'number')

        if (hasPresetCoords) {
          const posMap = new Map<string, { x: number; y: number }>()
          for (const n of dataset.nodes) {
            posMap.set(n.id, { x: n.x!, y: n.y! })
          }
          const layout = cy.layout({
            name: 'preset',
            positions: (node: cytoscape.NodeSingular) => posMap.get(node.id()) ?? node.position(),
            fit: false,
            animate: true,
            animationDuration: 420,
            stop: () => {
              if (cyRef.current) {
                fitElementsInSafeArea(cyRef.current, cyRef.current.elements(), {
                  animate: true,
                  duration: 320,
                  padding: 20,
                })
              }
            },
          } as cytoscape.LayoutOptions)
          layout.run()
          return
        }

        void ensureFcoseRegistered().then(() => {
          if (!cyRef.current) return
          const layout = cyRef.current.layout({
            ...getLayoutOptions(dataset),
            animate: true,
            animationDuration: 500,
          } as cytoscape.LayoutOptions)
          layout.run()
        })
      },
    }),
    [dataset]
  )

  return (
    <div
      ref={containerRef}
      className="w-full h-full touch-none select-none cursor-grab active:cursor-grabbing"
      aria-label="英语单词词汇图谱画布"
    />
  )
})

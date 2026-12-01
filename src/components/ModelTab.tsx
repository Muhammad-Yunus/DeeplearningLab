import React, { useState, useMemo, useRef } from 'react';
import {
  Search,
  Plus,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Code2,
  Download,
  Upload,
  RotateCcw,
  Wand2,
  Check,
  AlertCircle,
  Trash2,
  ChevronDown,
  ChevronRight,
  X,
} from 'lucide-react';
import {
  LAYER_CATEGORIES,
  LAYER_CATALOG,
  AUTOML_PRESETS,
  getLayerDefinition,
  inferGraphShapes,
  generateJsTorchCode,
  type GraphData,
  type GraphNode,
  type LayerCategory,
  type LayerType,
} from '../../shared/graphTypes';
import { LayerCategoryIcon } from './LayerIcons';
import type { DatasetItem, ProjectItem } from '../lib/api';

interface ModelTabProps {
  project: ProjectItem;
  activeDataset: DatasetItem | null;
  onSaveGraph: (nextGraph: GraphData) => Promise<void>;
}

const NODE_W = 212;
const NODE_H = 54;

export function ModelTab({ project, activeDataset, onSaveGraph }: ModelTabProps) {
  const [graph, setGraph] = useState<GraphData>(project.graphJson);
  const [history, setHistory] = useState<GraphData[]>([]);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(
    project.graphJson.nodes[1]?.id || project.graphJson.nodes[0]?.id || null
  );
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);

  // Left palette state
  const [advanceLayers, setAdvanceLayers] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [openCategories, setOpenCategories] = useState<Record<string, boolean>>({});

  // Right inspector state
  const [showAdvanceOptions, setShowAdvanceOptions] = useState(false);
  const [showMoreDocs, setShowMoreDocs] = useState(false);

  // Canvas viewport & interaction state
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 20, y: 20 });
  const [draggingNode, setDraggingNode] = useState<{
    id: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);
  const [panning, setPanning] = useState<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);
  const [connectingFrom, setConnectingFrom] = useState<{
    sourceId: string;
    currX: number;
    currY: number;
  } | null>(null);

  const [showCodeModal, setShowCodeModal] = useState(false);
  const [autoMlOpen, setAutoMlOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const canvasRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Sync if project switches
  React.useEffect(() => {
    setGraph(project.graphJson);
    setHistory([]);
    setSelectedNodeId(project.graphJson.nodes[1]?.id || project.graphJson.nodes[0]?.id || null);
  }, [project.id]);

  const expectedClasses =
    activeDataset && activeDataset.classes.length > 0 ? activeDataset.classes.length : undefined;

  const validation = useMemo(
    () => inferGraphShapes(graph, expectedClasses),
    [graph, expectedClasses]
  );

  const generatedCode = useMemo(
    () => generateJsTorchCode(graph, validation),
    [graph, validation]
  );

  function commitGraph(next: GraphData, persist = true) {
    setHistory((h) => [...h.slice(-15), graph]);
    setGraph(next);
    if (persist) {
      setSaving(true);
      onSaveGraph(next).finally(() => setSaving(false));
    }
  }

  function handleUndo() {
    if (history.length === 0) return;
    const prev = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setGraph(prev);
    onSaveGraph(prev).catch(() => {});
  }

  function addNode(type: LayerType, dropX?: number, dropY?: number) {
    const def = getLayerDefinition(type);
    const count = graph.nodes.filter((n) => n.type === type).length + 1;
    const id = `n_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const x =
      dropX !== undefined
        ? Math.round(dropX)
        : 120 + ((graph.nodes.length * 45) % 450);
    const y =
      dropY !== undefined
        ? Math.round(dropY)
        : 70 + ((graph.nodes.length * 75) % 340);

    const newNode: GraphNode = {
      id,
      type,
      name: `${def.prefix}_${count}`,
      x,
      y,
      params: { ...def.defaultParams },
    };

    const nextEdges = [...graph.edges];
    // Auto-connect to currently selected node if selected node has no outgoing edge yet
    if (selectedNodeId && type !== 'Input') {
      const hasOut = graph.edges.some((e) => e.source === selectedNodeId);
      if (!hasOut) {
        nextEdges.push({
          id: `e_${Date.now()}`,
          source: selectedNodeId,
          target: id,
        });
      }
    }

    commitGraph({ nodes: [...graph.nodes, newNode], edges: nextEdges });
    setSelectedNodeId(id);
    setSelectedEdgeId(null);
  }

  function deleteSelectedNode() {
    if (!selectedNodeId) return;
    const nextNodes = graph.nodes.filter((n) => n.id !== selectedNodeId);
    const nextEdges = graph.edges.filter(
      (e) => e.source !== selectedNodeId && e.target !== selectedNodeId
    );
    commitGraph({ nodes: nextNodes, edges: nextEdges });
    setSelectedNodeId(nextNodes[0]?.id || null);
  }

  function deleteSelectedEdge() {
    if (!selectedEdgeId) return;
    commitGraph({
      ...graph,
      edges: graph.edges.filter((e) => e.id !== selectedEdgeId),
    });
    setSelectedEdgeId(null);
  }

  function updateNodeParam(nodeId: string, key: string, value: string | number | boolean) {
    const nextNodes = graph.nodes.map((n) =>
      n.id === nodeId ? { ...n, params: { ...n.params, [key]: value } } : n
    );
    commitGraph({ ...graph, nodes: nextNodes });
  }

  function handleAutoLayout() {
    const cols = 3;
    const order = validation.orderedNodeIds.length
      ? validation.orderedNodeIds
      : graph.nodes.map((n) => n.id);
    const posMap = new Map<string, { x: number; y: number }>();
    order.forEach((id, idx) => {
      const col = Math.floor(idx / 4);
      const row = idx % 4;
      posMap.set(id, {
        x: 90 + (col % cols) * 300,
        y: 60 + row * 115,
      });
    });
    const nextNodes = graph.nodes.map((n) => ({
      ...n,
      ...(posMap.get(n.id) || { x: n.x, y: n.y }),
    }));
    commitGraph({ ...graph, nodes: nextNodes });
  }

  function handleFitToScreen() {
    setZoom(1);
    setPan({ x: 20, y: 20 });
  }

  function handleExportJson() {
    const blob = new Blob([JSON.stringify(graph, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.name.replace(/\s+/g, '_')}_model.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleImportJson(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    file.text().then((txt) => {
      try {
        const parsed = JSON.parse(txt);
        if (Array.isArray(parsed.nodes) && Array.isArray(parsed.edges)) {
          commitGraph(parsed);
        }
      } catch {
        // ignore invalid json
      }
    });
  }

  function screenToCanvas(clientX: number, clientY: number) {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return { x: 100, y: 100 };
    return {
      x: (clientX - rect.left - pan.x) / zoom,
      y: (clientY - rect.top - pan.y) / zoom,
    };
  }

  const filteredCatalog = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return LAYER_CATALOG.filter((l) => {
      if (!advanceLayers && l.advancedOnly) return false;
      if (!q) return true;
      return (
        l.displayName.toLowerCase().includes(q) ||
        l.category.toLowerCase().includes(q) ||
        l.type.toLowerCase().includes(q)
      );
    });
  }, [advanceLayers, searchQuery]);

  const groupedLayers = useMemo(() => {
    const map = new Map<LayerCategory, typeof filteredCatalog>();
    for (const cat of LAYER_CATEGORIES) map.set(cat, []);
    for (const item of filteredCatalog) {
      map.get(item.category)?.push(item);
    }
    return map;
  }, [filteredCatalog]);

  const selectedNode = graph.nodes.find((n) => n.id === selectedNodeId) || null;
  const selectedDef = selectedNode ? getLayerDefinition(selectedNode.type) : null;

  return (
    <div className="flex flex-1 min-h-0 overflow-hidden bg-white">
      {/* Left Layer Palette matching Screenshots 1 & 2 */}
      <aside className="w-56 lg:w-60 border-r border-slate-200 bg-white flex flex-col shrink-0 overflow-hidden">
        <div className="px-3.5 pt-3 pb-2 border-b border-slate-200 space-y-2.5">
          <div className="flex items-center justify-between">
            <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none">
              <button
                type="button"
                role="switch"
                aria-checked={advanceLayers}
                onClick={() => setAdvanceLayers((v) => !v)}
                className={`w-8 h-4 rounded-full transition-colors relative cursor-pointer ${
                  advanceLayers ? 'bg-[#139B8F]' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`absolute top-0.5 w-3 h-3 rounded-full bg-white transition-transform ${
                    advanceLayers ? 'left-4.5' : 'left-0.5'
                  }`}
                />
              </button>
              <span>Advance Layers</span>
            </label>
            <button
              type="button"
              onClick={() => addNode('Dense')}
              title="Quick add Dense layer"
              className="p-1 text-slate-600 hover:text-[#139B8F] cursor-pointer"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>

          <div className="relative">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search"
              className="w-full pb-1 pr-5 text-xs text-slate-800 border-b border-slate-300 focus:border-[#139B8F] focus:outline-none placeholder:text-slate-400"
            />
            {searchQuery ? (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-0 top-0 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            ) : (
              <Search className="w-3.5 h-3.5 text-slate-400 absolute right-0 top-0.5" />
            )}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-slate-200">
          {LAYER_CATEGORIES.map((category) => {
            const items = groupedLayers.get(category) || [];
            if (items.length === 0) return null;
            const isOpen = searchQuery.trim().length > 0 || Boolean(openCategories[category]);

            return (
              <div key={category}>
                <button
                  type="button"
                  onClick={() =>
                    setOpenCategories((prev) => ({ ...prev, [category]: !prev[category] }))
                  }
                  className="w-full px-3 py-2.5 flex items-center justify-between text-left hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <LayerCategoryIcon category={category} className="w-6 h-6 shrink-0" />
                    <span className="text-xs font-medium text-slate-700 truncate">{category}</span>
                  </div>
                  {isOpen ? (
                    <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  )}
                </button>

                {isOpen && (
                  <div className="bg-[#F1F5F9] divide-y divide-slate-200">
                    {items.map((layer) => (
                      <div
                        key={layer.type}
                        draggable
                        onDragStart={(e) => e.dataTransfer.setData('application/dll-layer', layer.type)}
                        onClick={() => addNode(layer.type)}
                        className="px-4 py-2 text-xs text-slate-700 hover:bg-[#E2E8F0] flex items-center justify-between cursor-grab active:cursor-grabbing select-none"
                      >
                        <span className="truncate">{layer.displayName}</span>
                        <span className="text-[11px] text-slate-400 font-mono">=</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </aside>

      {/* Center Interactive Neural Network Graph Canvas */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Toolbar matching Screenshots 1 & 2 */}
        <div className="h-11 bg-white border-b border-slate-200 px-3 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-1 sm:gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.1).toFixed(2))))}
              title="Zoom Out"
              className="p-1.5 text-slate-700 hover:bg-slate-100 rounded cursor-pointer"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleFitToScreen}
              title="Fit to Screen"
              className="p-1.5 text-slate-700 hover:bg-slate-100 rounded cursor-pointer"
            >
              <Maximize2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(1.6, Number((z + 0.1).toFixed(2))))}
              title="Zoom In"
              className="p-1.5 text-slate-700 hover:bg-slate-100 rounded cursor-pointer"
            >
              <ZoomIn className="w-4 h-4" />
            </button>

            <div className="h-4 w-px bg-slate-200 mx-0.5" />

            <button
              type="button"
              onClick={() => setShowCodeModal(true)}
              title="Inspect js-pytorch Code"
              className="p-1.5 text-slate-700 hover:bg-slate-100 rounded cursor-pointer"
            >
              <Code2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleExportJson}
              title="Download Graph JSON"
              className="p-1.5 text-slate-700 hover:bg-slate-100 rounded cursor-pointer"
            >
              <Download className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="Import Graph JSON"
              className="p-1.5 text-slate-700 hover:bg-slate-100 rounded cursor-pointer"
            >
              <Upload className="w-4 h-4" />
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json"
              onChange={handleImportJson}
              className="hidden"
            />
            <button
              type="button"
              onClick={handleUndo}
              disabled={history.length === 0}
              title="Undo"
              className="p-1.5 text-slate-700 hover:bg-slate-100 rounded cursor-pointer disabled:opacity-35"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleAutoLayout}
              title="Auto Layout Graph"
              className="p-1.5 text-slate-700 hover:bg-slate-100 rounded cursor-pointer"
            >
              <Wand2 className="w-4 h-4" />
            </button>

            <div className="relative ml-1">
              <button
                type="button"
                onClick={() => setAutoMlOpen((o) => !o)}
                className="px-2.5 py-1 text-xs text-slate-700 border-b border-slate-300 hover:border-[#139B8F] flex items-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <span>Load AutoML Model</span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
              </button>
              {autoMlOpen && (
                <div className="absolute left-0 mt-1 w-64 bg-white border border-slate-200 rounded shadow-md py-1 z-40">
                  {Object.entries(AUTOML_PRESETS).map(([key, preset]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => {
                        commitGraph(preset.graph);
                        setAutoMlOpen(false);
                      }}
                      className="w-full px-3 py-2 text-left text-xs text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {selectedEdgeId && (
              <button
                type="button"
                onClick={deleteSelectedEdge}
                className="ml-2 px-2 py-1 text-[11px] bg-red-50 text-red-600 border border-red-200 rounded cursor-pointer"
              >
                Remove Edge
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {saving && <span className="text-[11px] text-slate-400">Syncing...</span>}
            {validation.valid ? (
              <span
                title="Model graph validated for js-pytorch compilation"
                className="inline-flex items-center justify-center w-6 h-6 text-[#16A34A]"
              >
                <Check className="w-5 h-5 stroke-[2.5]" />
              </span>
            ) : (
              <span
                title={validation.errors.join(' | ')}
                className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-red-600 text-white cursor-help"
              >
                <AlertCircle className="w-4 h-4" />
              </span>
            )}
          </div>
        </div>

        {/* Grid Graph Canvas */}
        <div
          ref={canvasRef}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const type = e.dataTransfer.getData('application/dll-layer') as LayerType;
            if (type) {
              const pt = screenToCanvas(e.clientX, e.clientY);
              addNode(type, pt.x - NODE_W / 2, pt.y - NODE_H / 2);
            }
          }}
          onMouseDown={(e) => {
            if (e.target === canvasRef.current) {
              setSelectedEdgeId(null);
              setPanning({
                startX: e.clientX,
                startY: e.clientY,
                origX: pan.x,
                origY: pan.y,
              });
            }
          }}
          onMouseMove={(e) => {
            if (draggingNode) {
              const dx = (e.clientX - draggingNode.startX) / zoom;
              const dy = (e.clientY - draggingNode.startY) / zoom;
              setGraph((prev) => ({
                ...prev,
                nodes: prev.nodes.map((n) =>
                  n.id === draggingNode.id
                    ? {
                        ...n,
                        x: Math.round(draggingNode.origX + dx),
                        y: Math.round(draggingNode.origY + dy),
                      }
                    : n
                ),
              }));
            } else if (panning) {
              setPan({
                x: panning.origX + (e.clientX - panning.startX),
                y: panning.origY + (e.clientY - panning.startY),
              });
            } else if (connectingFrom) {
              const pt = screenToCanvas(e.clientX, e.clientY);
              setConnectingFrom((c) => (c ? { ...c, currX: pt.x, currY: pt.y } : null));
            }
          }}
          onMouseUp={() => {
            if (draggingNode) {
              setDraggingNode(null);
              onSaveGraph(graph).catch(() => {});
            }
            if (panning) setPanning(null);
            if (connectingFrom) setConnectingFrom(null);
          }}
          className="flex-1 studio-grid-bg relative overflow-hidden select-none"
        >
          <div
            style={{
              transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
              transformOrigin: '0 0',
            }}
            className="absolute inset-0 pointer-events-none"
          >
            {/* SVG Edges Layer */}
            <svg
              className="overflow-visible absolute top-0 left-0 w-full h-full pointer-events-auto"
              style={{ width: 2400, height: 1600 }}
            >
              {graph.edges.map((edge) => {
                const src = graph.nodes.find((n) => n.id === edge.source);
                const tgt = graph.nodes.find((n) => n.id === edge.target);
                if (!src || !tgt) return null;

                const sx = src.x + NODE_W / 2;
                const sy = src.y + NODE_H;
                const tx = tgt.x + NODE_W / 2;
                const ty = tgt.y;

                // Graceful loop-around bezier matching Screenshot 1 & 2 when target is higher/sideways
                let d: string;
                if (ty < sy - 10) {
                  const midX = (sx + tx) / 2;
                  const ctrlTop = Math.min(sy, ty) - 90;
                  d = `M ${sx} ${sy} C ${sx} ${sy + 70}, ${midX} ${sy + 70}, ${midX} ${(sy + ty) / 2} S ${tx} ${ctrlTop}, ${tx} ${ty}`;
                } else {
                  const dy = Math.max(45, Math.abs(ty - sy) * 0.55);
                  d = `M ${sx} ${sy} C ${sx} ${sy + dy}, ${tx} ${ty - dy}, ${tx} ${ty}`;
                }

                const isSelected = selectedEdgeId === edge.id;
                return (
                  <g
                    key={edge.id}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedEdgeId(edge.id);
                    }}
                    className="cursor-pointer"
                  >
                    <path d={d} stroke="transparent" strokeWidth={12} fill="none" />
                    <path
                      d={d}
                      stroke={isSelected ? '#0D9488' : '#0284C7'}
                      strokeWidth={isSelected ? 2.8 : 1.75}
                      fill="none"
                    />
                  </g>
                );
              })}

              {/* Live connection preview wire */}
              {connectingFrom && (() => {
                const src = graph.nodes.find((n) => n.id === connectingFrom.sourceId);
                if (!src) return null;
                const sx = src.x + NODE_W / 2;
                const sy = src.y + NODE_H;
                const tx = connectingFrom.currX;
                const ty = connectingFrom.currY;
                const dy = Math.max(40, Math.abs(ty - sy) * 0.5);
                return (
                  <path
                    d={`M ${sx} ${sy} C ${sx} ${sy + dy}, ${tx} ${ty - dy}, ${tx} ${ty}`}
                    stroke="#0D9488"
                    strokeWidth={2}
                    strokeDasharray="5 4"
                    fill="none"
                  />
                );
              })()}
            </svg>

            {/* Nodes Layer */}
            {graph.nodes.map((node) => {
              const shapeInfo = validation.nodeShapes[node.id];
              const isSelected = selectedNodeId === node.id;
              const hasError = Boolean(shapeInfo?.error);

              return (
                <div
                  key={node.id}
                  style={{ left: node.x, top: node.y, width: NODE_W }}
                  className="absolute pointer-events-auto"
                >
                  {/* Selection outer blue frame matching Screenshot 1 */}
                  <div
                    onMouseDown={(e) => {
                      e.stopPropagation();
                      setSelectedNodeId(node.id);
                      setSelectedEdgeId(null);
                      setDraggingNode({
                        id: node.id,
                        startX: e.clientX,
                        startY: e.clientY,
                        origX: node.x,
                        origY: node.y,
                      });
                    }}
                    className={`relative h-[54px] rounded-xl bg-[#ECF6FB] flex items-center px-3 gap-2.5 cursor-move transition-shadow ${
                      hasError
                        ? 'border-[1.5px] border-red-500 shadow-xs'
                        : isSelected
                          ? 'border border-[#3B82F6] ring-2 ring-[#3B82F6]/35 shadow-sm'
                          : 'border border-[#475569] hover:shadow-xs'
                    }`}
                  >
                    {/* Top Input Port */}
                    {node.type !== 'Input' && (
                      <div
                        onMouseUp={(e) => {
                          e.stopPropagation();
                          if (connectingFrom && connectingFrom.sourceId !== node.id) {
                            const exists = graph.edges.some(
                              (ed) =>
                                ed.source === connectingFrom.sourceId && ed.target === node.id
                            );
                            if (!exists) {
                              commitGraph({
                                ...graph,
                                edges: [
                                  ...graph.edges,
                                  {
                                    id: `e_${Date.now()}`,
                                    source: connectingFrom.sourceId,
                                    target: node.id,
                                  },
                                ],
                              });
                            }
                            setConnectingFrom(null);
                          }
                        }}
                        title="Drop connection here"
                        className="absolute -top-1.5 left-1/2 -translate-x-1/2 w-3 h-3 rounded-full bg-[#64748B] border border-[#1E293B] hover:bg-[#0D9488] hover:scale-125 transition-transform cursor-crosshair"
                      />
                    )}

                    <LayerCategoryIcon type={node.type} className="w-6 h-6 shrink-0" />
                    <span className="text-[13px] font-medium text-slate-800 truncate flex-1 text-center pr-3">
                      {node.name}
                    </span>

                    {/* Bottom Output Port */}
                    {node.type !== 'Output' && (
                      <div
                        onMouseDown={(e) => {
                          e.stopPropagation();
                          const pt = screenToCanvas(e.clientX, e.clientY);
                          setConnectingFrom({
                            sourceId: node.id,
                            currX: pt.x,
                            currY: pt.y,
                          });
                        }}
                        title="Drag to connect to next layer"
                        className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-3 h-3 rounded-full bg-[#64748B] border border-[#1E293B] hover:bg-[#0D9488] hover:scale-125 transition-transform cursor-crosshair"
                      />
                    )}
                  </div>

                  {/* Computed Tensor Shape directly below node matching Screenshots 1 & 2 */}
                  <div
                    className={`mt-1.5 text-center text-[12.5px] font-medium tabular-nums ${
                      hasError ? 'text-red-600' : 'text-slate-800'
                    }`}
                  >
                    {shapeInfo?.shapeLabel || '(None, ?)'}
                  </div>
                </div>
              );
            })}
          </div>

          {!validation.valid && validation.errors.length > 0 && (
            <div className="absolute bottom-3 left-3 max-w-md bg-red-50 border border-red-200 text-red-700 text-xs px-3 py-2 rounded shadow-xs">
              {validation.errors[0]}
            </div>
          )}
        </div>
      </div>

      {/* Right Property Inspector matching Screenshot 1 */}
      <aside className="w-64 lg:w-72 border-l border-slate-200 bg-white flex flex-col justify-between p-4 overflow-y-auto shrink-0">
        {selectedNode && selectedDef ? (
          <div className="space-y-4">
            <div className="text-xs text-slate-600 leading-relaxed">
              {selectedDef.description}{' '}
              <button
                type="button"
                onClick={() => setShowMoreDocs((v) => !v)}
                className="text-[#139B8F] hover:underline cursor-pointer"
              >
                {showMoreDocs ? 'less' : 'more...'}
              </button>
              {showMoreDocs && (
                <div className="mt-2 p-2 bg-slate-50 border border-slate-200 rounded font-mono text-[11px] text-slate-700">
                  {selectedDef.torchEquivalent}
                </div>
              )}
            </div>

            <div className="space-y-4 pt-1">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Layer Name</label>
                <input
                  type="text"
                  value={selectedNode.name}
                  onChange={(e) => {
                    const name = e.target.value;
                    commitGraph({
                      ...graph,
                      nodes: graph.nodes.map((n) =>
                        n.id === selectedNode.id ? { ...n, name } : n
                      ),
                    });
                  }}
                  className="w-full pb-1 text-sm text-slate-800 border-b border-slate-300 focus:border-[#139B8F] focus:outline-none"
                />
              </div>

              {selectedDef.fields
                .filter((f) => showAdvanceOptions || !f.advanced)
                .map((field) => {
                  const val = selectedNode.params[field.key] ?? selectedDef.defaultParams[field.key];
                  return (
                    <div key={field.key}>
                      <label className="block text-[11px] text-slate-400 mb-1">
                        {field.label}
                      </label>
                      {field.type === 'select' ? (
                        <select
                          value={String(val)}
                          onChange={(e) => updateNodeParam(selectedNode.id, field.key, e.target.value)}
                          className="w-full pb-1 text-sm text-slate-800 border-b border-slate-300 focus:border-[#139B8F] focus:outline-none bg-transparent cursor-pointer"
                        >
                          {field.options?.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      ) : field.type === 'boolean' ? (
                        <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(val)}
                            onChange={(e) =>
                              updateNodeParam(selectedNode.id, field.key, e.target.checked)
                            }
                            className="accent-[#139B8F]"
                          />
                          <span>{Boolean(val) ? 'Enabled' : 'Disabled'}</span>
                        </label>
                      ) : (
                        <input
                          type={field.type === 'number' ? 'number' : 'text'}
                          min={field.min}
                          max={field.max}
                          step={field.step}
                          value={String(val)}
                          onChange={(e) =>
                            updateNodeParam(
                              selectedNode.id,
                              field.key,
                              field.type === 'number' ? Number(e.target.value) : e.target.value
                            )
                          }
                          className="w-full pb-1 text-sm text-slate-800 border-b border-slate-300 focus:border-[#139B8F] focus:outline-none tabular-nums"
                        />
                      )}
                    </div>
                  );
                })}
            </div>
          </div>
        ) : (
          <div className="text-xs text-slate-400">
            Select a layer node on the canvas to configure its js-pytorch parameters.
          </div>
        )}

        <div className="pt-4 mt-4 border-t border-slate-100 space-y-3">
          <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer select-none">
            <button
              type="button"
              role="switch"
              aria-checked={showAdvanceOptions}
              onClick={() => setShowAdvanceOptions((v) => !v)}
              className={`w-8 h-4 rounded-full transition-colors relative cursor-pointer ${
                showAdvanceOptions ? 'bg-[#139B8F]' : 'bg-slate-300'
              }`}
            >
              <span
                className={`absolute top-0.5 w-3 h-3 rounded-full bg-white transition-transform ${
                  showAdvanceOptions ? 'left-4.5' : 'left-0.5'
                }`}
              />
            </button>
            <span>Show Advance Options</span>
          </label>

          {selectedNode && (
            <button
              type="button"
              onClick={deleteSelectedNode}
              className="w-full py-1.5 px-3 text-xs text-red-600 border border-red-200 hover:bg-red-50 rounded flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Delete Selected Layer
            </button>
          )}
        </div>
      </aside>

      {/* Generated js-pytorch Code Modal */}
      {showCodeModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-md shadow-xl border border-slate-200 w-full max-w-2xl overflow-hidden">
            <div className="px-5 py-3 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">
                Compiled js-pytorch Module Definition
              </h3>
              <button
                type="button"
                onClick={() => setShowCodeModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <pre className="p-5 bg-slate-900 text-slate-100 text-xs font-mono overflow-auto max-h-[65vh]">
              {generatedCode}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}

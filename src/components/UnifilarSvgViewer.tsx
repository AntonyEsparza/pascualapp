"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  ZoomIn,
  ZoomOut,
  Maximize2,
  Layers,
  Moon,
  Sun,
} from "lucide-react";
import { buildUnifilarDrawing, CadPrimitive } from "@/lib/layout";
import { SVG_DARK_THEME, SVG_LIGHT_THEME } from "@/lib/svg-serializer";
import { Breaker, ProjectMetadata } from "@/lib/types";

interface UnifilarSvgViewerProps {
  breakers: Breaker[];
  metadata: ProjectMetadata;
  showConfidenceHighlights?: boolean;
  compact?: boolean;
}

export function UnifilarSvgViewer({
  breakers,
  metadata,
  showConfidenceHighlights = true,
  compact = false,
}: UnifilarSvgViewerProps) {
  const drawing = useMemo(
    () => buildUnifilarDrawing(breakers, metadata),
    [breakers, metadata]
  );

  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const dragStart = useRef({ x: 0, y: 0, panX: 0, panY: 0 });
  const [cadDarkMode, setCadDarkMode] = useState(false);

  const theme = cadDarkMode ? SVG_DARK_THEME : SVG_LIGHT_THEME;

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.12 : 0.9;
    setZoom((z) => Math.min(5, Math.max(0.4, Number((z * factor).toFixed(2)))));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    setIsDragging(true);
    dragStart.current = {
      x: e.clientX,
      y: e.clientY,
      panX: pan.x,
      panY: pan.y,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    setPan({
      x: dragStart.current.panX + (e.clientX - dragStart.current.x),
      y: dragStart.current.panY + (e.clientY - dragStart.current.y),
    });
  };

  const handlePointerUp = () => {
    setIsDragging(false);
  };

  const resetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const renderPrimitive = (p: CadPrimitive, idx: number) => {
    const strokeColor = theme.layers[p.layer];

    switch (p.kind) {
      case "line":
        return (
          <line
            key={idx}
            x1={p.x1}
            y1={p.y1}
            x2={p.x2}
            y2={p.y2}
            stroke={strokeColor}
            strokeWidth={p.strokeWidth ?? 0.45}
            strokeLinecap="round"
            strokeDasharray={p.dashed ? "1.8 1.2" : undefined}
          />
        );
      case "rect":
        return (
          <rect
            key={idx}
            x={p.x}
            y={p.y}
            width={p.w}
            height={p.h}
            fill="none"
            stroke={strokeColor}
            strokeWidth={p.strokeWidth ?? 0.4}
            strokeDasharray={p.dashed ? "1.8 1.2" : undefined}
          />
        );
      case "circle":
        return (
          <circle
            key={idx}
            cx={p.cx}
            cy={p.cy}
            r={p.r}
            fill={p.filled ? strokeColor : "none"}
            stroke={strokeColor}
            strokeWidth={p.strokeWidth ?? 0.4}
          />
        );
      case "ellipse":
        return (
          <ellipse
            key={idx}
            cx={p.cx}
            cy={p.cy}
            rx={p.rx}
            ry={p.ry}
            fill="none"
            stroke={strokeColor}
            strokeWidth={p.strokeWidth ?? 0.45}
          />
        );
      case "text": {
        if (!p.text) return null;
        const anchor =
          p.align === "center"
            ? "middle"
            : p.align === "right"
            ? "end"
            : "start";
        let fill = strokeColor;
        if (showConfidenceHighlights && p.highlight === "media") {
          fill = theme.mediaHighlight;
        } else if (showConfidenceHighlights && p.highlight === "ilegible") {
          fill = theme.ilegibleHighlight;
        }
        return (
          <text
            key={idx}
            x={p.x}
            y={p.y}
            fill={fill}
            fontSize={p.size}
            fontWeight={p.bold ? 700 : 400}
            textAnchor={anchor}
            transform={p.rotation ? `rotate(${p.rotation} ${p.x} ${p.y})` : undefined}
            style={{ fontFamily: "Arial, Helvetica, sans-serif", userSelect: "none" }}
          >
            {p.text}
          </text>
        );
      }
    }
  };

  return (
    <div className="flex flex-col rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-sm">
      {/* CAD Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/80 text-xs">
        <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300 font-medium">
          <Layers className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
          <span>
            Unifilar Vectorial ({drawing.width}×{drawing.height} mm)
          </span>
          <span className="hidden sm:inline text-slate-400">|</span>
          <span className="hidden sm:inline font-mono text-[11px] text-slate-500 dark:text-slate-400">
            IG: {drawing.stats.generales} · ID: {drawing.stats.diferenciales} · ITM:{" "}
            {drawing.stats.circuitos}
          </span>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setCadDarkMode((v) => !v)}
            title="Alternar fondo de plano CAD (Claro / Oscuro)"
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
          >
            {cadDarkMode ? (
              <>
                <Sun className="w-3.5 h-3.5 text-amber-400" />
                <span className="hidden sm:inline">Lámina Blanca</span>
              </>
            ) : (
              <>
                <Moon className="w-3.5 h-3.5 text-sky-500" />
                <span className="hidden sm:inline">Modo AutoCAD</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.4, Number((z - 0.2).toFixed(2))))}
            title="Alejar"
            className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <span className="px-1.5 font-mono text-[11px] min-w-[44px] text-center">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(5, Number((z + 0.2).toFixed(2))))}
            title="Acercar"
            className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={resetView}
            title="Ajustar a pantalla"
            className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Interactive Pan & Zoom Viewport */}
      <div
        onWheel={handleWheel}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className={`relative overflow-hidden select-none touch-none ${
          compact ? "h-[320px] sm:h-[380px]" : "h-[440px] sm:h-[560px]"
        } ${
          cadDarkMode ? "bg-slate-950" : "bg-slate-100 dark:bg-slate-950"
        } bg-cad-grid ${isDragging ? "cursor-grabbing" : "cursor-grab"}`}
      >
        <div
          className="w-full h-full flex items-center justify-center p-3"
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            transformOrigin: "center center",
            transition: isDragging ? "none" : "transform 0.08s ease-out",
          }}
        >
          <svg
            viewBox={`0 0 ${drawing.width} ${drawing.height}`}
            className="w-full h-full max-w-full max-h-full shadow-md rounded-sm"
            style={{ background: theme.background }}
          >
            <rect
              x={0}
              y={0}
              width={drawing.width}
              height={drawing.height}
              fill={theme.background}
            />
            {drawing.primitives.map((p, idx) => renderPrimitive(p, idx))}
          </svg>
        </div>

        <div className="pointer-events-none absolute bottom-2 left-2 px-2 py-0.5 rounded bg-slate-900/70 text-white text-[10px] font-mono">
          Arrastra para mover · Rueda/Botones para zoom
        </div>
      </div>
    </div>
  );
}

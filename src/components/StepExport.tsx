"use client";

import React, { useState } from "react";
import {
  ArrowLeft,
  Download,
  FileCode2,
  FileText,
  Loader2,
  Ruler,
  CheckCircle2,
} from "lucide-react";
import { buildUnifilarDrawing } from "@/lib/layout";
import { serializeDrawingToSvg, SVG_LIGHT_THEME } from "@/lib/svg-serializer";
import { Breaker, ProjectMetadata } from "@/lib/types";
import { UnifilarSvgViewer } from "./UnifilarSvgViewer";

interface StepExportProps {
  breakers: Breaker[];
  metadata: ProjectMetadata;
  onChangeMetadata: (next: ProjectMetadata) => void;
  onBack: () => void;
}

export function StepExport({
  breakers,
  metadata,
  onChangeMetadata,
  onBack,
}: StepExportProps) {
  const [downloadingDxf, setDownloadingDxf] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [exportSuccess, setExportSuccess] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  const safeSlug = (metadata.tableroNombre || "unifilar")
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/gi, "_")
    .replace(/^_+|_+$/g, "");

  const handleDownloadDxf = async () => {
    setDownloadingDxf(true);
    setExportError(null);
    setExportSuccess(null);
    try {
      const res = await fetch("/api/export/dxf", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ breakers, metadata }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "No se pudo generar el archivo DXF.");
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `unifilar_${safeSlug || "tablero"}.dxf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setExportSuccess("Archivo DXF generado con capas estándar AutoCAD.");
    } catch (err) {
      setExportError(
        err instanceof Error ? err.message : "Error al exportar DXF."
      );
    } finally {
      setDownloadingDxf(false);
    }
  };

  const handleDownloadSvg = () => {
    setExportError(null);
    const drawing = buildUnifilarDrawing(breakers, metadata);
    const svgString = serializeDrawingToSvg(drawing, SVG_LIGHT_THEME, false);
    const blob = new Blob([svgString], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `unifilar_${safeSlug || "tablero"}.svg`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setExportSuccess("Archivo SVG vectorial descargado.");
  };

  const handleDownloadPdf = async () => {
    setDownloadingPdf(true);
    setExportError(null);
    setExportSuccess(null);
    try {
      const drawing = buildUnifilarDrawing(breakers, metadata);
      const svgString = serializeDrawingToSvg(drawing, SVG_LIGHT_THEME, false);

      // Parse SVG into a detached DOM element and render vectorially into jsPDF
      const parser = new DOMParser();
      const svgDoc = parser.parseFromString(svgString, "image/svg+xml");
      const svgElement = svgDoc.documentElement;

      const [{ jsPDF }, { svg2pdf }] = await Promise.all([
        import("jspdf"),
        import("svg2pdf.js"),
      ]);

      const doc = new jsPDF({
        orientation: "landscape",
        unit: "mm",
        format: [drawing.width, drawing.height],
      });

      await svg2pdf(svgElement, doc, {
        x: 0,
        y: 0,
        width: drawing.width,
        height: drawing.height,
      });

      doc.save(`unifilar_${safeSlug || "tablero"}.pdf`);
      setExportSuccess("Lámina PDF vectorial descargada y lista para imprimir.");
    } catch (err) {
      console.error("Error exportando PDF:", err);
      setExportError("No se pudo generar el PDF vectorial. Intenta descargar SVG.");
    } finally {
      setDownloadingPdf(false);
    }
  };

  const updateField = (key: keyof ProjectMetadata, value: string) => {
    onChangeMetadata({ ...metadata, [key]: value });
  };

  return (
    <div className="space-y-5">
      {/* Top Action Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Volver al editor
          </button>
          <div>
            <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
              Plano Unifilar Listo para Exportar
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Capas DXF: ACOMETIDA_BARRAS · SIMBOLOS · TEXTOS · MARCO_CAJETIN
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={downloadingDxf}
            onClick={handleDownloadDxf}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-60 text-white text-sm font-semibold shadow-sm transition-colors"
          >
            {downloadingDxf ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Ruler className="w-4 h-4" />
            )}
            Descargar DXF (AutoCAD)
          </button>

          <button
            type="button"
            disabled={downloadingPdf}
            onClick={handleDownloadPdf}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:opacity-90 disabled:opacity-60 text-sm font-semibold shadow-sm transition-opacity"
          >
            {downloadingPdf ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <FileText className="w-4 h-4" />
            )}
            Descargar PDF
          </button>

          <button
            type="button"
            onClick={handleDownloadSvg}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-sm font-semibold transition-colors"
          >
            <FileCode2 className="w-4 h-4" />
            SVG
          </button>
        </div>
      </div>

      {/* Feedback messages */}
      {exportSuccess && (
        <div className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/60 text-emerald-800 dark:text-emerald-300 text-xs font-medium">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {exportSuccess}
        </div>
      )}
      {exportError && (
        <div className="px-4 py-2.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-red-800 dark:text-red-300 text-xs font-medium">
          {exportError}
        </div>
      )}

      {/* Full-size Interactive SVG Viewer */}
      <UnifilarSvgViewer
        breakers={breakers}
        metadata={metadata}
        showConfidenceHighlights={false}
      />

      {/* Cajetín (Title Block) Configuration */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Download className="w-4 h-4 text-sky-600" />
              Datos del Cajetín (Se reflejan en DXF, PDF y SVG)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Edita el membrete técnico de la lámina antes de descargar.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
          <label className="space-y-1 sm:col-span-2 lg:col-span-2">
            <span className="font-medium text-slate-600 dark:text-slate-400">
              Nombre del Proyecto
            </span>
            <input
              type="text"
              value={metadata.nombreProyecto}
              onChange={(e) => updateField("nombreProyecto", e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
          </label>

          <label className="space-y-1">
            <span className="font-medium text-slate-600 dark:text-slate-400">
              Nombre del Tablero
            </span>
            <input
              type="text"
              value={metadata.tableroNombre}
              onChange={(e) => updateField("tableroNombre", e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
            />
          </label>

          <label className="space-y-1">
            <span className="font-medium text-slate-600 dark:text-slate-400">
              Ubicación
            </span>
            <input
              type="text"
              value={metadata.ubicacion}
              onChange={(e) => updateField("ubicacion", e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
          </label>

          <label className="space-y-1">
            <span className="font-medium text-slate-600 dark:text-slate-400">
              Responsable / Electricista
            </span>
            <input
              type="text"
              value={metadata.responsable}
              onChange={(e) => updateField("responsable", e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
          </label>

          <label className="space-y-1">
            <span className="font-medium text-slate-600 dark:text-slate-400">
              Fecha
            </span>
            <input
              type="date"
              value={metadata.fecha}
              onChange={(e) => updateField("fecha", e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
            />
          </label>

          <label className="space-y-1">
            <span className="font-medium text-slate-600 dark:text-slate-400">
              Tensión / Sistema
            </span>
            <input
              type="text"
              value={metadata.tensionSistema}
              onChange={(e) => updateField("tensionSistema", e.target.value)}
              placeholder="220V~ 60Hz 1Ø"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
            />
          </label>

          <label className="space-y-1">
            <span className="font-medium text-slate-600 dark:text-slate-400">
              Normativa
            </span>
            <input
              type="text"
              value={metadata.norma}
              onChange={(e) => updateField("norma", e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
            />
          </label>
        </div>
      </div>
    </div>
  );
}

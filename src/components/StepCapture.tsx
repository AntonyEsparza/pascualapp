"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Camera,
  Upload,
  RotateCcw,
  RotateCw,
  Sparkles,
  FlaskConical,
  Crop,
  AlertCircle,
  Loader2,
  X,
} from "lucide-react";
import { Breaker } from "@/lib/types";

interface StepCaptureProps {
  onAnalysisComplete: (
    breakers: Breaker[],
    processedImageDataUrl: string,
    notes?: string
  ) => void;
  onLoadSample: () => void;
}

export function StepCapture({
  onAnalysisComplete,
  onLoadSample,
}: StepCaptureProps) {
  const [rawImageUrl, setRawImageUrl] = useState<string | null>(null);
  const [rotation, setRotation] = useState(0); // 0, 90, 180, 270
  // Crop percentages (0..100)
  const [cropTop, setCropTop] = useState(0);
  const [cropBottom, setCropBottom] = useState(0);
  const [cropLeft, setCropLeft] = useState(0);
  const [cropRight, setCropRight] = useState(0);
  const [showCropControls, setShowCropControls] = useState(false);

  const [model, setModel] = useState<"gemini-3.5-flash" | "gemini-3.5-flash-lite">(
    "gemini-3.5-flash"
  );
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement>(null);

  const handleFileSelected = (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Por favor selecciona una imagen válida (JPG, PNG o WEBP).");
      return;
    }
    setError(null);
    const reader = new FileReader();
    reader.onload = () => {
      setRawImageUrl(reader.result as string);
      setRotation(0);
      setCropTop(0);
      setCropBottom(0);
      setCropLeft(0);
      setCropRight(0);
    };
    reader.readAsDataURL(file);
  };

  // Render rotated + cropped preview onto canvas
  useEffect(() => {
    if (!rawImageUrl || !previewCanvasRef.current) return;
    const canvas = previewCanvasRef.current;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const img = new Image();
    img.onload = () => {
      // First rotate onto an offscreen canvas
      const rad = (rotation * Math.PI) / 180;
      const isSwapped = rotation % 180 !== 0;
      const rotW = isSwapped ? img.height : img.width;
      const rotH = isSwapped ? img.width : img.height;

      // Limit max dimension for fast upload & crisp Gemini Vision reading (max 1600px)
      const scale = Math.min(1, 1600 / Math.max(rotW, rotH));
      const scaledW = Math.round(rotW * scale);
      const scaledH = Math.round(rotH * scale);

      const offscreen = document.createElement("canvas");
      offscreen.width = scaledW;
      offscreen.height = scaledH;
      const octx = offscreen.getContext("2d");
      if (!octx) return;

      octx.translate(scaledW / 2, scaledH / 2);
      octx.rotate(rad);
      octx.drawImage(
        img,
        (-img.width * scale) / 2,
        (-img.height * scale) / 2,
        img.width * scale,
        img.height * scale
      );

      // Apply crop
      const sx = Math.round((cropLeft / 100) * scaledW);
      const sy = Math.round((cropTop / 100) * scaledH);
      const sw = Math.max(
        20,
        Math.round(scaledW * (1 - (cropLeft + cropRight) / 100))
      );
      const sh = Math.max(
        20,
        Math.round(scaledH * (1 - (cropTop + cropBottom) / 100))
      );

      canvas.width = sw;
      canvas.height = sh;
      ctx.clearRect(0, 0, sw, sh);
      ctx.drawImage(offscreen, sx, sy, sw, sh, 0, 0, sw, sh);
    };
    img.src = rawImageUrl;
  }, [rawImageUrl, rotation, cropTop, cropBottom, cropLeft, cropRight]);

  const handleAnalyze = async () => {
    if (!previewCanvasRef.current) return;
    setIsAnalyzing(true);
    setError(null);

    try {
      const processedDataUrl = previewCanvasRef.current.toDataURL(
        "image/jpeg",
        0.9
      );

      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageBase64: processedDataUrl,
          mimeType: "image/jpeg",
          model,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Error al analizar la imagen.");
      }

      if (!data.interruptores || data.interruptores.length === 0) {
        throw new Error(
          "No se detectaron interruptores en la imagen. Intenta recortar más cerca del riel DIN o mejorar la iluminación."
        );
      }

      onAnalysisComplete(data.interruptores, processedDataUrl, data.notas_tecnicas);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Error de conexión con la API."
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      {/* Quick Test Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl border border-sky-200 dark:border-sky-900/60 bg-sky-50/70 dark:bg-sky-950/30">
        <div>
          <p className="text-sm font-semibold text-sky-900 dark:text-sky-200">
            ¿Quieres probar el editor, el visor SVG y la exportación DXF ahora?
          </p>
          <p className="text-xs text-sky-700 dark:text-sky-400 mt-0.5">
            Carga un tablero residencial completo de ejemplo (1 General, 2 Diferenciales, 6 Termomagnéticos) sin subir foto ni API Key.
          </p>
        </div>
        <button
          type="button"
          onClick={onLoadSample}
          className="shrink-0 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold shadow-sm transition-colors"
        >
          <FlaskConical className="w-4 h-4" />
          Cargar tablero de ejemplo
        </button>
      </div>

      {/* Upload / Camera Card */}
      {!rawImageUrl ? (
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            handleFileSelected(e.dataTransfer.files?.[0]);
          }}
          className="rounded-2xl border-2 border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-8 sm:p-12 text-center space-y-5 transition-colors hover:border-sky-400 dark:hover:border-sky-600"
        >
          <div className="mx-auto w-14 h-14 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-sky-600 dark:text-sky-400">
            <Camera className="w-7 h-7" />
          </div>

          <div className="space-y-1.5">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Captura o sube la foto del tablero eléctrico
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              Procura tomar la foto de frente a los rieles DIN, con buena luz y sin reflejos en los códigos de amperaje (JPG, PNG, WEBP).
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            {/* Native mobile camera capture */}
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={(e) => handleFileSelected(e.target.files?.[0])}
            />
            <button
              type="button"
              onClick={() => cameraInputRef.current?.click()}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-semibold text-sm hover:opacity-90 transition-opacity"
            >
              <Camera className="w-4 h-4" />
              Tomar foto con cámara
            </button>

            {/* Standard file upload */}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => handleFileSelected(e.target.files?.[0])}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 font-semibold text-sm hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
            >
              <Upload className="w-4 h-4" />
              Subir archivo (JPG / PNG / WEBP)
            </button>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-sm">
          {/* Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/80">
            <span className="text-sm font-semibold text-slate-800 dark:text-slate-100">
              Ajustar imagen antes de analizar
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setRotation((r) => (r + 270) % 360)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-700"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                -90°
              </button>
              <button
                type="button"
                onClick={() => setRotation((r) => (r + 90) % 360)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-700"
              >
                <RotateCw className="w-3.5 h-3.5" />
                +90°
              </button>
              <button
                type="button"
                onClick={() => setShowCropControls((v) => !v)}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
                  showCropControls
                    ? "border-sky-500 bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300"
                    : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700"
                }`}
              >
                <Crop className="w-3.5 h-3.5" />
                Recortar
              </button>
              <button
                type="button"
                onClick={() => {
                  setRawImageUrl(null);
                  setError(null);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-200 dark:border-red-900/50 text-red-600 dark:text-red-400 text-xs font-medium hover:bg-red-50 dark:hover:bg-red-950/30"
              >
                <X className="w-3.5 h-3.5" />
                Cambiar
              </button>
            </div>
          </div>

          {/* Crop Sliders */}
          {showCropControls && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 px-4 py-3 bg-slate-50/70 dark:bg-slate-800/40 border-b border-slate-200 dark:border-slate-800 text-xs">
              <label className="space-y-1">
                <span className="text-slate-600 dark:text-slate-300 font-medium">
                  Superior ({cropTop}%)
                </span>
                <input
                  type="range"
                  min={0}
                  max={45}
                  value={cropTop}
                  onChange={(e) => setCropTop(Number(e.target.value))}
                  className="w-full accent-sky-600"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-600 dark:text-slate-300 font-medium">
                  Inferior ({cropBottom}%)
                </span>
                <input
                  type="range"
                  min={0}
                  max={45}
                  value={cropBottom}
                  onChange={(e) => setCropBottom(Number(e.target.value))}
                  className="w-full accent-sky-600"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-600 dark:text-slate-300 font-medium">
                  Izquierda ({cropLeft}%)
                </span>
                <input
                  type="range"
                  min={0}
                  max={45}
                  value={cropLeft}
                  onChange={(e) => setCropLeft(Number(e.target.value))}
                  className="w-full accent-sky-600"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-600 dark:text-slate-300 font-medium">
                  Derecha ({cropRight}%)
                </span>
                <input
                  type="range"
                  min={0}
                  max={45}
                  value={cropRight}
                  onChange={(e) => setCropRight(Number(e.target.value))}
                  className="w-full accent-sky-600"
                />
              </label>
            </div>
          )}

          {/* Canvas Preview */}
          <div className="p-4 bg-slate-100 dark:bg-slate-950 flex items-center justify-center min-h-[260px] max-h-[440px]">
            <canvas
              ref={previewCanvasRef}
              className="max-w-full max-h-[400px] rounded-lg shadow border border-slate-200 dark:border-slate-800 object-contain"
            />
          </div>

          {/* Analyze Action Footer */}
          <div className="p-4 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs">
              <span className="text-slate-500 dark:text-slate-400 font-medium">
                Modelo IA:
              </span>
              <select
                value={model}
                onChange={(e) =>
                  setModel(
                    e.target.value as "gemini-3.5-flash" | "gemini-3.5-flash-lite"
                  )
                }
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 font-medium"
              >
                <option value="gemini-3.5-flash">
                  Gemini 3.5 Flash (Alta precisión)
                </option>
                <option value="gemini-3.5-flash-lite">
                  Gemini 3.5 Flash Lite (Ultra rápido en campo)
                </option>
              </select>
            </div>

            <button
              type="button"
              disabled={isAnalyzing}
              onClick={handleAnalyze}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-60 text-white font-semibold text-sm shadow-sm transition-colors"
            >
              {isAnalyzing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Analizando tablero con IA...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  Detectar Interruptores con IA
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Error Box */}
      {error && (
        <div className="flex items-start gap-3 p-4 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 text-red-800 dark:text-red-200 text-sm">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-red-600 dark:text-red-400" />
          <div className="space-y-1">
            <p className="font-semibold">No se pudo completar el análisis</p>
            <p className="text-xs opacity-90">{error}</p>
          </div>
        </div>
      )}
    </div>
  );
}

"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  Eye,
  Image as ImageIcon,
  Plus,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import {
  Breaker,
  BreakerCurve,
  BreakerPoles,
  BreakerType,
  DifferentialClass,
  DifferentialSensitivity,
  ProjectMetadata,
  formatBreakerSpec,
} from "@/lib/types";
import { UnifilarSvgViewer } from "./UnifilarSvgViewer";

interface StepEditorProps {
  breakers: Breaker[];
  metadata: ProjectMetadata;
  photoDataUrl: string | null;
  aiNotes?: string;
  onChangeBreakers: (next: Breaker[]) => void;
  onNextStep: () => void;
}

const AMP_PRESETS = [6, 10, 16, 20, 25, 32, 40, 50, 63, 80, 100, 125];

export function StepEditor({
  breakers,
  metadata,
  photoDataUrl,
  aiNotes,
  onChangeBreakers,
  onNextStep,
}: StepEditorProps) {
  const [rightPanelMode, setRightPanelMode] = useState<"svg" | "photo">("svg");

  const flaggedCount = breakers.filter((b) => b.confianza !== "alta").length;
  const ilegibleCount = breakers.filter((b) => b.confianza === "ilegible").length;

  // Potential upstream parents: General and Diferenciales
  const upstreamCandidates = breakers.filter(
    (b) => b.tipo === "general" || b.tipo === "diferencial"
  );

  const updateBreaker = (id: string, patch: Partial<Breaker>) => {
    onChangeBreakers(
      breakers.map((b) => {
        if (b.id !== id) return b;
        const updated = { ...b, ...patch };
        // Keep fields consistent when switching type
        if (patch.tipo === "diferencial") {
          updated.curva = null;
          updated.sensibilidad_mA = updated.sensibilidad_mA ?? 30;
          updated.clase_diferencial = updated.clase_diferencial ?? "AC";
        } else if (patch.tipo) {
          updated.sensibilidad_mA = null;
          updated.clase_diferencial = null;
          updated.curva = updated.curva ?? "C";
        }
        if (patch.tipo === "general") {
          updated.padre_id = null;
        }
        return updated;
      })
    );
  };

  const addBreaker = (tipo: BreakerType) => {
    const id = `${tipo.slice(0, 3)}-${Date.now().toString(36).slice(-4)}`;
    const general = breakers.find((b) => b.tipo === "general");
    const lastDif = [...breakers].reverse().find((b) => b.tipo === "diferencial");

    let padre_id: string | null = null;
    if (tipo === "diferencial") {
      padre_id = general?.id ?? null;
    } else if (tipo === "termomagnetico" || tipo === "otro") {
      padre_id = lastDif?.id ?? general?.id ?? null;
    }

    const circuitNum =
      breakers.filter((b) => b.tipo === "termomagnetico" || b.tipo === "otro")
        .length + 1;

    const newItem: Breaker = {
      id,
      tipo,
      polos: "2P",
      amperaje_A: tipo === "general" ? 40 : tipo === "diferencial" ? 40 : 16,
      curva: tipo === "diferencial" ? null : "C",
      sensibilidad_mA: tipo === "diferencial" ? 30 : null,
      clase_diferencial: tipo === "diferencial" ? "AC" : null,
      poder_corte_kA: tipo === "diferencial" ? null : "6kA",
      etiqueta_circuito:
        tipo === "general"
          ? "Llave General"
          : tipo === "diferencial"
          ? `Diferencial ${breakers.filter((b) => b.tipo === "diferencial").length + 1}`
          : `Circuito C${circuitNum}`,
      padre_id,
      confianza: "alta",
    };

    onChangeBreakers([...breakers, newItem]);
  };

  const deleteBreaker = (id: string) => {
    // Also unlink any children pointing to this breaker
    onChangeBreakers(
      breakers
        .filter((b) => b.id !== id)
        .map((b) => (b.padre_id === id ? { ...b, padre_id: null } : b))
    );
  };

  const moveBreaker = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= breakers.length) return;
    const copy = [...breakers];
    const [item] = copy.splice(index, 1);
    copy.splice(target, 0, item);
    onChangeBreakers(copy);
  };

  return (
    <div className="space-y-4">
      {/* Validation Status Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm">
        <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm">
          {flaggedCount > 0 ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 font-semibold">
              <AlertTriangle className="w-4 h-4" />
              {flaggedCount} {flaggedCount === 1 ? "llave requiere" : "llaves requieren"} revisión en campo
              {ilegibleCount > 0 && ` (${ilegibleCount} ilegible)`}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-semibold">
              <CheckCircle2 className="w-4 h-4" />
              Todos los interruptores verificados
            </span>
          )}
          {aiNotes && (
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Nota IA: {aiNotes}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={onNextStep}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold transition-colors shrink-0"
        >
          Ir a Exportar Unifilar
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      {/* Main Split View */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left/Top: Live SVG Preview + Original Photo Toggle */}
        <div className="lg:col-span-5 lg:sticky lg:top-20 space-y-3">
          {photoDataUrl && (
            <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800 w-fit text-xs font-medium">
              <button
                type="button"
                onClick={() => setRightPanelMode("svg")}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md transition-colors ${
                  rightPanelMode === "svg"
                    ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm"
                    : "text-slate-600 dark:text-slate-400"
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                Unifilar en vivo
              </button>
              <button
                type="button"
                onClick={() => setRightPanelMode("photo")}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md transition-colors ${
                  rightPanelMode === "photo"
                    ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm"
                    : "text-slate-600 dark:text-slate-400"
                }`}
              >
                <ImageIcon className="w-3.5 h-3.5" />
                Foto original
              </button>
            </div>
          )}

          {rightPanelMode === "photo" && photoDataUrl ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 shadow-sm">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={photoDataUrl}
                alt="Foto del tablero eléctrico"
                className="w-full max-h-[420px] object-contain rounded-lg bg-slate-100 dark:bg-slate-950"
              />
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-2 text-center">
                Compara los valores leídos con la fotografía del tablero.
              </p>
            </div>
          ) : (
            <UnifilarSvgViewer
              breakers={breakers}
              metadata={metadata}
              showConfidenceHighlights
              compact
            />
          )}

          {/* Add Breaker Quick Buttons */}
          <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2">
            <p className="text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider">
              Agregar interruptor manualmente
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => addBreaker("general")}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-semibold"
              >
                <Plus className="w-3.5 h-3.5 text-sky-600" />
                General (IG)
              </button>
              <button
                type="button"
                onClick={() => addBreaker("diferencial")}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-semibold"
              >
                <Plus className="w-3.5 h-3.5 text-indigo-600" />
                Diferencial (ID)
              </button>
              <button
                type="button"
                onClick={() => addBreaker("termomagnetico")}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-semibold"
              >
                <Plus className="w-3.5 h-3.5 text-emerald-600" />
                Termomagnético (ITM)
              </button>
            </div>
          </div>
        </div>

        {/* Right: Editable Breaker Cards */}
        <div className="lg:col-span-7 space-y-3">
          {breakers.length === 0 ? (
            <div className="p-8 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-center text-sm text-slate-500">
              No hay interruptores cargados. Agrega una llave general, diferencial o termomagnético para comenzar.
            </div>
          ) : (
            breakers.map((b, index) => {
              const isIlegible = b.confianza === "ilegible";
              const isMedia = b.confianza === "media";

              const borderClass = isIlegible
                ? "border-red-400 dark:border-red-700 ring-1 ring-red-300/60 dark:ring-red-800/50 bg-red-50/40 dark:bg-red-950/20"
                : isMedia
                ? "border-amber-400 dark:border-amber-700 ring-1 ring-amber-300/60 dark:ring-amber-800/50 bg-amber-50/40 dark:bg-amber-950/20"
                : "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900";

              const typeBadgeClass =
                b.tipo === "general"
                  ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900"
                  : b.tipo === "diferencial"
                  ? "bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300"
                  : "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300";

              return (
                <div
                  key={b.id}
                  className={`rounded-xl border p-3.5 sm:p-4 shadow-xs transition-colors space-y-3 ${borderClass}`}
                >
                  {/* Card Header */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[11px] text-slate-400">
                        #{index + 1}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-md text-[11px] font-bold uppercase tracking-wide ${typeBadgeClass}`}
                      >
                        {b.tipo}
                      </span>
                      <span className="font-mono text-xs font-bold text-slate-800 dark:text-slate-100">
                        {formatBreakerSpec(b)}
                      </span>
                      {isIlegible && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-red-100 dark:bg-red-900/60 text-red-700 dark:text-red-300">
                          <ShieldAlert className="w-3 h-3" />
                          Ilegible — Revisar
                        </span>
                      )}
                      {isMedia && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-300">
                          <AlertTriangle className="w-3 h-3" />
                          Confianza media
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1">
                      {b.confianza !== "alta" && (
                        <button
                          type="button"
                          onClick={() => updateBreaker(b.id, { confianza: "alta" })}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold mr-1"
                        >
                          <CheckCircle2 className="w-3 h-3" />
                          Confirmar
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => moveBreaker(index, -1)}
                        disabled={index === 0}
                        title="Subir orden"
                        className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveBreaker(index, 1)}
                        disabled={index === breakers.length - 1}
                        title="Bajar orden"
                        className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteBreaker(b.id)}
                        title="Eliminar interruptor"
                        className="p-1.5 rounded-md border border-red-200 dark:border-red-900/60 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Editable Fields Grid */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                    {/* Etiqueta */}
                    <label className="col-span-2 space-y-1">
                      <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        Etiqueta / Circuito
                      </span>
                      <input
                        type="text"
                        value={b.etiqueta_circuito}
                        onChange={(e) =>
                          updateBreaker(b.id, { etiqueta_circuito: e.target.value })
                        }
                        placeholder="Ej. Tomacorrientes Cocina"
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white font-medium focus:outline-none focus:ring-2 focus:ring-sky-500"
                      />
                    </label>

                    {/* Tipo */}
                    <label className="space-y-1">
                      <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        Tipo
                      </span>
                      <select
                        value={b.tipo}
                        onChange={(e) =>
                          updateBreaker(b.id, {
                            tipo: e.target.value as BreakerType,
                          })
                        }
                        className="w-full px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                      >
                        <option value="general">General (IG)</option>
                        <option value="diferencial">Diferencial (ID)</option>
                        <option value="termomagnetico">Termomagnético</option>
                        <option value="otro">Otro</option>
                      </select>
                    </label>

                    {/* Polos */}
                    <label className="space-y-1">
                      <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        Polos
                      </span>
                      <select
                        value={b.polos}
                        onChange={(e) =>
                          updateBreaker(b.id, {
                            polos: e.target.value as BreakerPoles,
                          })
                        }
                        className="w-full px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                      >
                        <option value="1P">1P</option>
                        <option value="2P">2P</option>
                        <option value="3P">3P</option>
                        <option value="4P">4P</option>
                      </select>
                    </label>

                    {/* Amperaje */}
                    <label className="space-y-1">
                      <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        Amperaje (A)
                      </span>
                      <input
                        type="number"
                        min={1}
                        max={1600}
                        list={`amps-${b.id}`}
                        value={b.amperaje_A}
                        onChange={(e) =>
                          updateBreaker(b.id, {
                            amperaje_A: Math.max(1, Number(e.target.value) || 1),
                          })
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                      />
                      <datalist id={`amps-${b.id}`}>
                        {AMP_PRESETS.map((a) => (
                          <option key={a} value={a} />
                        ))}
                      </datalist>
                    </label>

                    {/* Conditional fields: Diferencial vs Termomagnético/General */}
                    {b.tipo === "diferencial" ? (
                      <>
                        <label className="space-y-1">
                          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                            Sensibilidad
                          </span>
                          <select
                            value={b.sensibilidad_mA ?? 30}
                            onChange={(e) =>
                              updateBreaker(b.id, {
                                sensibilidad_mA: Number(
                                  e.target.value
                                ) as DifferentialSensitivity,
                              })
                            }
                            className="w-full px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                          >
                            <option value={30}>30 mA</option>
                            <option value={300}>300 mA</option>
                          </select>
                        </label>
                        <label className="space-y-1">
                          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                            Clase Dif.
                          </span>
                          <select
                            value={b.clase_diferencial ?? "AC"}
                            onChange={(e) =>
                              updateBreaker(b.id, {
                                clase_diferencial: (e.target.value ||
                                  null) as DifferentialClass,
                              })
                            }
                            className="w-full px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                          >
                            <option value="AC">AC</option>
                            <option value="A">A</option>
                            <option value="SI">SI (Superinmunizado)</option>
                          </select>
                        </label>
                      </>
                    ) : (
                      <>
                        <label className="space-y-1">
                          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                            Curva
                          </span>
                          <select
                            value={b.curva ?? ""}
                            onChange={(e) =>
                              updateBreaker(b.id, {
                                curva: (e.target.value || null) as BreakerCurve,
                              })
                            }
                            className="w-full px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                          >
                            <option value="">Sin curva</option>
                            <option value="B">Curva B</option>
                            <option value="C">Curva C</option>
                            <option value="D">Curva D</option>
                          </select>
                        </label>
                        <label className="space-y-1">
                          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                            Poder de corte
                          </span>
                          <input
                            type="text"
                            value={b.poder_corte_kA ?? ""}
                            onChange={(e) =>
                              updateBreaker(b.id, {
                                poder_corte_kA: e.target.value || null,
                              })
                            }
                            placeholder="Ej. 6kA, 10kA"
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                          />
                        </label>
                      </>
                    )}

                    {/* Jerarquía (padre_id) */}
                    {b.tipo !== "general" && (
                      <label className="col-span-2 sm:col-span-1 space-y-1">
                        <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                          Depende de (Aguas arriba)
                        </span>
                        <select
                          value={b.padre_id ?? ""}
                          onChange={(e) =>
                            updateBreaker(b.id, {
                              padre_id: e.target.value || null,
                            })
                          }
                          className="w-full px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                        >
                          <option value="">Barra Principal (Directo)</option>
                          {upstreamCandidates
                            .filter((p) => p.id !== b.id)
                            .map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.tipo === "general" ? "[IG] " : "[ID] "}
                                {p.etiqueta_circuito} ({formatBreakerSpec(p)})
                              </option>
                            ))}
                        </select>
                      </label>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

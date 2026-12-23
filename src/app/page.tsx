"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Zap,
  Camera,
  SlidersHorizontal,
  Download,
  Moon,
  Sun,
  FlaskConical,
  LogOut,
} from "lucide-react";
import { Breaker, ProjectMetadata } from "@/lib/types";
import { SAMPLE_BREAKERS, SAMPLE_METADATA } from "@/lib/sample-data";
import { StepCapture } from "@/components/StepCapture";
import { StepEditor } from "@/components/StepEditor";
import { StepExport } from "@/components/StepExport";

type Step = 1 | 2 | 3;

export default function HomePage() {
  const router = useRouter();
  const [step, setStep] = useState<Step>(1);
  const [breakers, setBreakers] = useState<Breaker[]>([]);
  const [metadata, setMetadata] = useState<ProjectMetadata>(SAMPLE_METADATA);
  const [photoDataUrl, setPhotoDataUrl] = useState<string | null>(null);
  const [aiNotes, setAiNotes] = useState<string | undefined>(undefined);
  const [darkMode, setDarkMode] = useState(false);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  };

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
  }, [darkMode]);

  const handleLoadSample = () => {
    setBreakers(SAMPLE_BREAKERS.map((b) => ({ ...b })));
    setMetadata({
      ...SAMPLE_METADATA,
      fecha: new Date().toISOString().slice(0, 10),
    });
    setPhotoDataUrl(null);
    setAiNotes(
      "Tablero de ejemplo cargado (2 llaves marcadas para demostrar la validación visual en campo)."
    );
    setStep(2);
  };

  const handleAnalysisComplete = (
    detected: Breaker[],
    processedImage: string,
    notes?: string
  ) => {
    setBreakers(detected);
    setPhotoDataUrl(processedImage);
    setAiNotes(notes);
    setStep(2);
  };

  const steps: { id: Step; label: string; icon: React.ReactNode }[] = [
    { id: 1, label: "1. Subir Foto", icon: <Camera className="w-4 h-4" /> },
    {
      id: 2,
      label: "2. Revisar y Conectar",
      icon: <SlidersHorizontal className="w-4 h-4" />,
    },
    {
      id: 3,
      label: "3. Descargar Unifilar",
      icon: <Download className="w-4 h-4" />,
    },
  ];

  return (
    <div className="min-h-screen flex flex-col">
      {/* Sticky Engineering Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-slate-950/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-sky-600 text-white flex items-center justify-center shadow-sm">
              <Zap className="w-4.5 h-4.5" />
            </div>
            <div className="leading-tight">
              <h1 className="text-sm sm:text-base font-bold tracking-tight text-slate-900 dark:text-white">
                UnifilarCAD
              </h1>
              <p className="text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400 hidden sm:block">
                Visión IA · Diagrama Unifilar IEC · Exportación AutoCAD DXF
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleLoadSample}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-sky-200 dark:border-sky-900 bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 text-xs font-semibold hover:bg-sky-100 dark:hover:bg-sky-900/60 transition-colors"
            >
              <FlaskConical className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Cargar tablero de ejemplo</span>
              <span className="sm:hidden">Ejemplo</span>
            </button>

            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              title="Cambiar tema Claro / Oscuro"
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              {darkMode ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>

            <button
              type="button"
              onClick={handleLogout}
              title="Cerrar sesión"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-red-50 hover:text-red-600 hover:border-red-200 dark:hover:bg-red-950/40 dark:hover:text-red-400 text-xs font-semibold transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Salir</span>
            </button>
          </div>
        </div>

        {/* 3-Step Guided Stepper */}
        <div className="border-t border-slate-100 dark:border-slate-900 bg-slate-50/80 dark:bg-slate-900/50">
          <nav className="max-w-7xl mx-auto px-4 sm:px-6 py-2 flex items-center justify-center gap-1.5 sm:gap-3 overflow-x-auto">
            {steps.map((s) => {
              const isActive = step === s.id;
              const isDisabled = s.id > 1 && breakers.length === 0;
              return (
                <button
                  key={s.id}
                  type="button"
                  disabled={isDisabled}
                  onClick={() => setStep(s.id)}
                  className={`inline-flex items-center gap-1.5 px-3 sm:px-4 py-1.5 rounded-full text-xs sm:text-sm font-semibold whitespace-nowrap transition-all ${
                    isActive
                      ? "bg-slate-900 dark:bg-sky-600 text-white shadow-xs"
                      : isDisabled
                      ? "text-slate-400 dark:text-slate-600 cursor-not-allowed"
                      : "text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800"
                  }`}
                >
                  {s.icon}
                  {s.label}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6">
        {step === 1 && (
          <StepCapture
            onAnalysisComplete={handleAnalysisComplete}
            onLoadSample={handleLoadSample}
          />
        )}

        {step === 2 && (
          <StepEditor
            breakers={breakers}
            metadata={metadata}
            photoDataUrl={photoDataUrl}
            aiNotes={aiNotes}
            onChangeBreakers={setBreakers}
            onNextStep={() => setStep(3)}
          />
        )}

        {step === 3 && (
          <StepExport
            breakers={breakers}
            metadata={metadata}
            onChangeMetadata={setMetadata}
            onBack={() => setStep(2)}
          />
        )}
      </main>

      {/* Subtle Technical Footer */}
      <footer className="border-t border-slate-200 dark:border-slate-800 py-3 px-4 text-center text-[11px] text-slate-500 dark:text-slate-400">
        UnifilarCAD · Simbología IEC 60617 / CNE · Salida vectorial exacta en AutoCAD DXF, SVG y PDF
      </footer>
    </div>
  );
}

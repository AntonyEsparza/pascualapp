export type BreakerType = "general" | "diferencial" | "termomagnetico" | "otro";
export type BreakerPoles = "1P" | "2P" | "3P" | "4P";
export type BreakerCurve = "B" | "C" | "D" | null;
export type DifferentialSensitivity = 30 | 300 | null;
export type DifferentialClass = "AC" | "A" | "SI" | null;
export type ConfidenceLevel = "alta" | "media" | "ilegible";

export interface Breaker {
  id: string;
  tipo: BreakerType;
  polos: BreakerPoles;
  amperaje_A: number;
  curva: BreakerCurve;
  sensibilidad_mA: DifferentialSensitivity;
  clase_diferencial: DifferentialClass;
  poder_corte_kA: string | null;
  etiqueta_circuito: string;
  padre_id: string | null;
  confianza: ConfidenceLevel;
}

export interface ProjectMetadata {
  nombreProyecto: string;
  ubicacion: string;
  fecha: string;
  responsable: string;
  tableroNombre: string;
  tensionSistema: string;
  norma: string;
}

export interface AnalysisResponse {
  interruptores: Breaker[];
  notas_tecnicas?: string;
  modelo_usado?: string;
}

export function formatBreakerSpec(b: Breaker): string {
  const parts: string[] = [b.polos];

  if (b.tipo === "diferencial") {
    parts.push(`${b.amperaje_A}A`);
    if (b.sensibilidad_mA) parts.push(`${b.sensibilidad_mA}mA`);
    if (b.clase_diferencial) parts.push(b.clase_diferencial);
  } else {
    const curvePrefix = b.curva ? b.curva : "";
    parts.push(`${curvePrefix}${b.amperaje_A}A`);
    if (b.poder_corte_kA) parts.push(b.poder_corte_kA);
  }

  return parts.join(" ");
}

export function getPoleCount(polos: BreakerPoles): number {
  switch (polos) {
    case "1P":
      return 1;
    case "2P":
      return 2;
    case "3P":
      return 3;
    case "4P":
      return 4;
    default:
      return 2;
  }
}

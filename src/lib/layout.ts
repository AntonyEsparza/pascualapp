import { Breaker, ProjectMetadata, formatBreakerSpec, getPoleCount } from "./types";

export type CadLayer =
  | "ACOMETIDA_BARRAS"
  | "SIMBOLOS"
  | "TEXTOS"
  | "MARCO_CAJETIN";

export interface CadLine {
  kind: "line";
  layer: CadLayer;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  strokeWidth?: number; // visual weight in mm
  dashed?: boolean;
}

export interface CadRect {
  kind: "rect";
  layer: CadLayer;
  x: number;
  y: number;
  w: number;
  h: number;
  strokeWidth?: number;
  dashed?: boolean;
}

export interface CadCircle {
  kind: "circle";
  layer: CadLayer;
  cx: number;
  cy: number;
  r: number;
  filled?: boolean;
  strokeWidth?: number;
}

export interface CadEllipse {
  kind: "ellipse";
  layer: CadLayer;
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  strokeWidth?: number;
}

export interface CadText {
  kind: "text";
  layer: CadLayer;
  x: number;
  y: number;
  text: string;
  size: number; // height in mm
  align?: "left" | "center" | "right";
  bold?: boolean;
  rotation?: number; // degrees, 0 horizontal, -90 vertical downward
  highlight?: "none" | "media" | "ilegible";
}

export type CadPrimitive = CadLine | CadRect | CadCircle | CadEllipse | CadText;

export interface UnifilarDrawing {
  width: number; // mm
  height: number; // mm
  primitives: CadPrimitive[];
  stats: {
    totalBreakers: number;
    generales: number;
    diferenciales: number;
    circuitos: number;
  };
}

interface BranchGroup {
  diferencial: Breaker | null;
  children: Breaker[];
}

function addPoleSlashes(
  primitives: CadPrimitive[],
  x: number,
  y: number,
  poles: number
) {
  const count = Math.min(Math.max(poles, 1), 4);
  const spacing = 2.2;
  const startY = y - ((count - 1) * spacing) / 2;
  for (let i = 0; i < count; i++) {
    const sy = startY + i * spacing;
    primitives.push({
      kind: "line",
      layer: "SIMBOLOS",
      x1: x - 2.6,
      y1: sy + 1.4,
      x2: x + 2.6,
      y2: sy - 1.4,
      strokeWidth: 0.35,
    });
  }
}

/**
 * Draws an IEC 60617 Circuit Breaker (Interruptor Termomagnético / General)
 * Centered horizontally at x, spanning vertically from yTop to yBottom (height = 24mm)
 */
function addMcbSymbol(
  primitives: CadPrimitive[],
  x: number,
  yTop: number,
  poles: number,
  isMain: boolean
) {
  const h = 24;
  const yMidTop = yTop + 5;
  const yMidBot = yTop + 19;

  // Pole slashes above the switch contact
  addPoleSlashes(primitives, x, yTop + 2.5, poles);

  // Top connection stub
  primitives.push({
    kind: "line",
    layer: "SIMBOLOS",
    x1: x,
    y1: yTop,
    x2: x,
    y2: yMidTop,
    strokeWidth: isMain ? 0.65 : 0.45,
  });

  // IEC circuit breaker cross 'X' at upper contact
  const cr = 1.6;
  primitives.push(
    {
      kind: "line",
      layer: "SIMBOLOS",
      x1: x - cr,
      y1: yMidTop - cr,
      x2: x + cr,
      y2: yMidTop + cr,
      strokeWidth: 0.45,
    },
    {
      kind: "line",
      layer: "SIMBOLOS",
      x1: x - cr,
      y1: yMidTop + cr,
      x2: x + cr,
      y2: yMidTop - cr,
      strokeWidth: 0.45,
    }
  );

  // Hinged contact blade (angled to the left, IEC standard)
  primitives.push({
    kind: "line",
    layer: "SIMBOLOS",
    x1: x,
    y1: yMidBot,
    x2: x - 5.5,
    y2: yMidTop + 0.8,
    strokeWidth: isMain ? 0.65 : 0.5,
  });

  // Lower hinge dot
  primitives.push({
    kind: "circle",
    layer: "SIMBOLOS",
    cx: x,
    cy: yMidBot,
    r: 0.9,
    filled: true,
  });

  // Thermal + Magnetic trip block to the left of blade
  const tripX = x - 8.5;
  const tripY = yTop + 9.5;
  primitives.push(
    // Dashed mechanical link from blade to trip unit
    {
      kind: "line",
      layer: "SIMBOLOS",
      x1: x - 3.0,
      y1: yTop + 12,
      x2: tripX + 3.2,
      y2: yTop + 12,
      strokeWidth: 0.3,
      dashed: true,
    },
    // Trip unit enclosure (thermal square + magnetic arc representation)
    {
      kind: "rect",
      layer: "SIMBOLOS",
      x: tripX - 1.5,
      y: tripY,
      w: 4.5,
      h: 5.5,
      strokeWidth: 0.35,
    },
    // Thermal step glyph inside upper half
    {
      kind: "line",
      layer: "SIMBOLOS",
      x1: tripX - 0.5,
      y1: tripY + 1.5,
      x2: tripX + 0.5,
      y2: tripY + 1.5,
      strokeWidth: 0.3,
    },
    {
      kind: "line",
      layer: "SIMBOLOS",
      x1: tripX + 0.5,
      y1: tripY + 1.5,
      x2: tripX + 0.5,
      y2: tripY + 2.7,
      strokeWidth: 0.3,
    },
    {
      kind: "line",
      layer: "SIMBOLOS",
      x1: tripX + 0.5,
      y1: tripY + 2.7,
      x2: tripX + 2.0,
      y2: tripY + 2.7,
      strokeWidth: 0.3,
    },
    // Magnetic trip indicator (I>) in lower half
    {
      kind: "line",
      layer: "SIMBOLOS",
      x1: tripX - 0.5,
      y1: tripY + 4.3,
      x2: tripX + 2.0,
      y2: tripY + 4.3,
      strokeWidth: 0.3,
    }
  );

  // Bottom connection stub
  primitives.push({
    kind: "line",
    layer: "SIMBOLOS",
    x1: x,
    y1: yMidBot,
    x2: x,
    y2: yTop + h,
    strokeWidth: isMain ? 0.65 : 0.45,
  });
}

/**
 * Draws an IEC 60617 Residual Current Device (Interruptor Diferencial / ID)
 * Centered horizontally at x, spanning vertically from yTop to yTop + 26
 */
function addRcdSymbol(
  primitives: CadPrimitive[],
  x: number,
  yTop: number,
  poles: number
) {
  const h = 26;
  const yMidTop = yTop + 5;
  const yMidBot = yTop + 17;
  const yToroid = yTop + 21.5;

  addPoleSlashes(primitives, x, yTop + 2.5, poles);

  // Top stub
  primitives.push({
    kind: "line",
    layer: "SIMBOLOS",
    x1: x,
    y1: yTop,
    x2: x,
    y2: yMidTop,
    strokeWidth: 0.5,
  });

  // Upper contact circle (load-break switch)
  primitives.push({
    kind: "circle",
    layer: "SIMBOLOS",
    cx: x,
    cy: yMidTop,
    r: 1.0,
    filled: false,
    strokeWidth: 0.45,
  });

  // Switch blade
  primitives.push({
    kind: "line",
    layer: "SIMBOLOS",
    x1: x,
    y1: yMidBot,
    x2: x - 5.2,
    y2: yMidTop + 0.8,
    strokeWidth: 0.55,
  });

  // Lower hinge dot
  primitives.push({
    kind: "circle",
    layer: "SIMBOLOS",
    cx: x,
    cy: yMidBot,
    r: 0.9,
    filled: true,
  });

  // Vertical line through toroid to bottom
  primitives.push({
    kind: "line",
    layer: "SIMBOLOS",
    x1: x,
    y1: yMidBot,
    x2: x,
    y2: yTop + h,
    strokeWidth: 0.5,
  });

  // Differential sensing toroid (ellipse around conductor)
  primitives.push({
    kind: "ellipse",
    layer: "SIMBOLOS",
    cx: x,
    cy: yToroid,
    rx: 4.2,
    ry: 1.8,
    strokeWidth: 0.45,
  });

  // Sensing link from toroid to switch blade
  primitives.push(
    {
      kind: "line",
      layer: "SIMBOLOS",
      x1: x - 4.2,
      y1: yToroid,
      x2: x - 8.5,
      y2: yToroid,
      strokeWidth: 0.35,
      dashed: true,
    },
    {
      kind: "line",
      layer: "SIMBOLOS",
      x1: x - 8.5,
      y1: yToroid,
      x2: x - 8.5,
      y2: yTop + 11.5,
      strokeWidth: 0.35,
      dashed: true,
    },
    {
      kind: "line",
      layer: "SIMBOLOS",
      x1: x - 8.5,
      y1: yTop + 11.5,
      x2: x - 2.8,
      y2: yTop + 11.5,
      strokeWidth: 0.35,
      dashed: true,
    }
  );
}

/**
 * Draws an IEC Protective Earth (PE) ground symbol
 */
function addEarthSymbol(primitives: CadPrimitive[], x: number, yTop: number) {
  primitives.push(
    {
      kind: "line",
      layer: "SIMBOLOS",
      x1: x,
      y1: yTop,
      x2: x,
      y2: yTop + 9,
      strokeWidth: 0.45,
    },
    {
      kind: "line",
      layer: "SIMBOLOS",
      x1: x - 5,
      y1: yTop + 9,
      x2: x + 5,
      y2: yTop + 9,
      strokeWidth: 0.55,
    },
    {
      kind: "line",
      layer: "SIMBOLOS",
      x1: x - 3.3,
      y1: yTop + 11.2,
      x2: x + 3.3,
      y2: yTop + 11.2,
      strokeWidth: 0.5,
    },
    {
      kind: "line",
      layer: "SIMBOLOS",
      x1: x - 1.6,
      y1: yTop + 13.4,
      x2: x + 1.6,
      y2: yTop + 13.4,
      strokeWidth: 0.45,
    },
    {
      kind: "text",
      layer: "TEXTOS",
      x,
      y: yTop + 18,
      text: "BARRA PE",
      size: 2.8,
      align: "center",
      bold: true,
    }
  );
}

/**
 * Draws a downward load arrow at the end of a circuit branch
 */
function addLoadArrow(primitives: CadPrimitive[], x: number, yTip: number) {
  primitives.push(
    {
      kind: "line",
      layer: "SIMBOLOS",
      x1: x - 1.8,
      y1: yTip - 3.5,
      x2: x,
      y2: yTip,
      strokeWidth: 0.45,
    },
    {
      kind: "line",
      layer: "SIMBOLOS",
      x1: x + 1.8,
      y1: yTip - 3.5,
      x2: x,
      y2: yTip,
      strokeWidth: 0.45,
    }
  );
}

function wrapText(text: string, maxChars: number): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = "";
  for (const w of words) {
    if (!current) {
      current = w;
    } else if (current.length + 1 + w.length <= maxChars) {
      current += " " + w;
    } else {
      lines.push(current);
      current = w;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, 3);
}

export function buildUnifilarDrawing(
  breakers: Breaker[],
  metadata: ProjectMetadata
): UnifilarDrawing {
  const primitives: CadPrimitive[] = [];

  // 1. Classify breakers into hierarchy
  const general =
    breakers.find((b) => b.tipo === "general") ?? null;
  const diferenciales = breakers.filter((b) => b.tipo === "diferencial");
  const leafBreakers = breakers.filter(
    (b) => b.tipo === "termomagnetico" || b.tipo === "otro"
  );

  const difIds = new Set(diferenciales.map((d) => d.id));

  const groups: BranchGroup[] = [];
  for (const dif of diferenciales) {
    const children = leafBreakers.filter((b) => b.padre_id === dif.id);
    groups.push({ diferencial: dif, children });
  }

  // Leaf breakers connected directly to General or with no Diferencial parent
  const directLeaves = leafBreakers.filter(
    (b) => !b.padre_id || !difIds.has(b.padre_id)
  );
  if (directLeaves.length > 0 || groups.length === 0) {
    groups.push({ diferencial: null, children: directLeaves });
  }

  // 2. Compute horizontal geometry
  const margin = 14;
  const branchPitch = 40; // mm between circuit columns
  const groupGap = 24; // extra mm between differential groups
  const leftPadding = 44; // space for PE ground symbol & busbar label
  const rightPadding = 32;

  const groupWidths = groups.map((g) => {
    const slots = Math.max(g.children.length, 1);
    return slots * branchPitch;
  });

  const totalContentWidth =
    groupWidths.reduce((acc, w) => acc + w, 0) +
    Math.max(0, groups.length - 1) * groupGap;

  const minWidth = 420; // A3 landscape width in mm
  const width = Math.max(
    minWidth,
    margin * 2 + leftPadding + totalContentWidth + rightPadding
  );
  const height = 297; // A3 landscape height in mm

  // Center the diagram content horizontally
  const contentStartX =
    margin + leftPadding + Math.max(0, (width - margin * 2 - leftPadding - rightPadding - totalContentWidth) / 2);

  // Vertical Y-levels (top-down in mm)
  const yFeederTop = 26;
  const yGeneralTop = 44;
  const yGeneralBot = yGeneralTop + 24; // 68
  const yMainBus = 86;
  const yDifTop = 100;
  const yDifBot = yDifTop + 26; // 126
  const ySubBus = 144;
  const yMcbTop = 158;
  const yMcbBot = yMcbTop + 24; // 182
  const yLoadTip = 204;

  // 3. Draw Border & Title Block (MARCO_CAJETIN)
  primitives.push(
    // Outer sheet border
    {
      kind: "rect",
      layer: "MARCO_CAJETIN",
      x: 6,
      y: 6,
      w: width - 12,
      h: height - 12,
      strokeWidth: 0.6,
    },
    // Inner technical frame
    {
      kind: "rect",
      layer: "MARCO_CAJETIN",
      x: 10,
      y: 10,
      w: width - 20,
      h: height - 20,
      strokeWidth: 0.35,
    },
    // Header label top-left
    {
      kind: "text",
      layer: "TEXTOS",
      x: 16,
      y: 19,
      text: `DIAGRAMA UNIFILAR — ${metadata.tableroNombre || "TABLERO GENERAL"}`,
      size: 4.5,
      align: "left",
      bold: true,
    },
    {
      kind: "text",
      layer: "TEXTOS",
      x: 16,
      y: 24.5,
      text: `SISTEMA: ${metadata.tensionSistema || "220V~ 60Hz"}   |   NORMA: ${metadata.norma || "IEC 60617 / CNE"}`,
      size: 2.8,
      align: "left",
    }
  );

  // Title Block (Cajetín) bottom-right
  const cbW = 165;
  const cbH = 42;
  const cbX = width - 10 - cbW;
  const cbY = height - 10 - cbH;

  primitives.push(
    {
      kind: "rect",
      layer: "MARCO_CAJETIN",
      x: cbX,
      y: cbY,
      w: cbW,
      h: cbH,
      strokeWidth: 0.55,
    },
    // Horizontal dividers inside cajetín
    {
      kind: "line",
      layer: "MARCO_CAJETIN",
      x1: cbX,
      y1: cbY + 14,
      x2: cbX + cbW,
      y2: cbY + 14,
      strokeWidth: 0.35,
    },
    {
      kind: "line",
      layer: "MARCO_CAJETIN",
      x1: cbX,
      y1: cbY + 28,
      x2: cbX + cbW,
      y2: cbY + 28,
      strokeWidth: 0.35,
    },
    // Vertical dividers in row 2 and 3
    {
      kind: "line",
      layer: "MARCO_CAJETIN",
      x1: cbX + 100,
      y1: cbY + 14,
      x2: cbX + 100,
      y2: cbY + cbH,
      strokeWidth: 0.35,
    },
    // Cajetín labels & values
    {
      kind: "text",
      layer: "TEXTOS",
      x: cbX + 3,
      y: cbY + 4.5,
      text: "PROYECTO:",
      size: 2.2,
      align: "left",
    },
    {
      kind: "text",
      layer: "TEXTOS",
      x: cbX + 3,
      y: cbY + 10.5,
      text: (metadata.nombreProyecto || "Sin título").slice(0, 52),
      size: 3.4,
      align: "left",
      bold: true,
    },
    {
      kind: "text",
      layer: "TEXTOS",
      x: cbX + 3,
      y: cbY + 18.5,
      text: "UBICACIÓN:",
      size: 2.2,
      align: "left",
    },
    {
      kind: "text",
      layer: "TEXTOS",
      x: cbX + 3,
      y: cbY + 24.5,
      text: (metadata.ubicacion || "—").slice(0, 32),
      size: 3.0,
      align: "left",
    },
    {
      kind: "text",
      layer: "TEXTOS",
      x: cbX + 103,
      y: cbY + 18.5,
      text: "TABLERO:",
      size: 2.2,
      align: "left",
    },
    {
      kind: "text",
      layer: "TEXTOS",
      x: cbX + 103,
      y: cbY + 24.5,
      text: (metadata.tableroNombre || "TG-01").slice(0, 20),
      size: 3.0,
      align: "left",
      bold: true,
    },
    {
      kind: "text",
      layer: "TEXTOS",
      x: cbX + 3,
      y: cbY + 32.5,
      text: "RESPONSABLE:",
      size: 2.2,
      align: "left",
    },
    {
      kind: "text",
      layer: "TEXTOS",
      x: cbX + 3,
      y: cbY + 38.5,
      text: (metadata.responsable || "—").slice(0, 32),
      size: 3.0,
      align: "left",
    },
    {
      kind: "text",
      layer: "TEXTOS",
      x: cbX + 103,
      y: cbY + 32.5,
      text: "FECHA / ESCALA:",
      size: 2.2,
      align: "left",
    },
    {
      kind: "text",
      layer: "TEXTOS",
      x: cbX + 103,
      y: cbY + 38.5,
      text: `${metadata.fecha || "—"}  |  S/E`,
      size: 3.0,
      align: "left",
    }
  );

  // 4. Calculate X positions for each group and branch
  let cursorX = contentStartX;
  const groupPositions: {
    group: BranchGroup;
    centerX: number;
    branchXs: number[];
  }[] = [];

  for (let i = 0; i < groups.length; i++) {
    const g = groups[i];
    const gWidth = groupWidths[i];
    const branchXs: number[] = [];

    if (g.children.length > 0) {
      for (let j = 0; j < g.children.length; j++) {
        branchXs.push(cursorX + branchPitch / 2 + j * branchPitch);
      }
    } else {
      branchXs.push(cursorX + gWidth / 2);
    }

    const centerX =
      branchXs.length === 1
        ? branchXs[0]
        : (branchXs[0] + branchXs[branchXs.length - 1]) / 2;

    groupPositions.push({ group: g, centerX, branchXs });
    cursorX += gWidth + groupGap;
  }

  // Main feeder center X
  const allMainDropXs: number[] = [];
  for (const gp of groupPositions) {
    if (gp.group.diferencial) {
      allMainDropXs.push(gp.centerX);
    } else {
      allMainDropXs.push(...gp.branchXs);
    }
  }

  const mainBusMinX =
    allMainDropXs.length > 0 ? Math.min(...allMainDropXs) - 10 : width / 2 - 40;
  const mainBusMaxX =
    allMainDropXs.length > 0 ? Math.max(...allMainDropXs) + 10 : width / 2 + 40;
  const mainCenterX = (mainBusMinX + mainBusMaxX) / 2;

  // 5. Draw Acometida & Main Breaker (Interruptor General)
  primitives.push(
    {
      kind: "line",
      layer: "ACOMETIDA_BARRAS",
      x1: mainCenterX,
      y1: yFeederTop,
      x2: mainCenterX,
      y2: general ? yGeneralTop : yMainBus,
      strokeWidth: 0.8,
    },
    {
      kind: "text",
      layer: "TEXTOS",
      x: mainCenterX + 4,
      y: yFeederTop + 6,
      text: `ACOMETIDA (${metadata.tensionSistema || "220V~"})`,
      size: 3.1,
      align: "left",
      bold: true,
    }
  );

  if (general) {
    addMcbSymbol(
      primitives,
      mainCenterX,
      yGeneralTop,
      getPoleCount(general.polos),
      true
    );
    // Line from General bottom to Main Busbar
    primitives.push({
      kind: "line",
      layer: "ACOMETIDA_BARRAS",
      x1: mainCenterX,
      y1: yGeneralBot,
      x2: mainCenterX,
      y2: yMainBus,
      strokeWidth: 0.8,
    });
    // General labels
    primitives.push(
      {
        kind: "text",
        layer: "TEXTOS",
        x: mainCenterX + 8,
        y: yGeneralTop + 9,
        text: "IG — INTERRUPTOR GENERAL",
        size: 3.2,
        align: "left",
        bold: true,
        highlight: general.confianza === "alta" ? "none" : general.confianza,
      },
      {
        kind: "text",
        layer: "TEXTOS",
        x: mainCenterX + 8,
        y: yGeneralTop + 14.5,
        text: formatBreakerSpec(general),
        size: 3.3,
        align: "left",
        bold: true,
        highlight: general.confianza === "alta" ? "none" : general.confianza,
      },
      {
        kind: "text",
        layer: "TEXTOS",
        x: mainCenterX + 8,
        y: yGeneralTop + 19.5,
        text: general.etiqueta_circuito || "",
        size: 2.7,
        align: "left",
      }
    );
  }

  // 6. Main Distribution Busbar (Barra de Distribución Principal)
  primitives.push(
    {
      kind: "line",
      layer: "ACOMETIDA_BARRAS",
      x1: mainBusMinX,
      y1: yMainBus,
      x2: mainBusMaxX,
      y2: yMainBus,
      strokeWidth: 1.4,
    },
    {
      kind: "circle",
      layer: "ACOMETIDA_BARRAS",
      cx: mainCenterX,
      cy: yMainBus,
      r: 1.3,
      filled: true,
    },
    {
      kind: "text",
      layer: "TEXTOS",
      x: mainBusMinX,
      y: yMainBus - 3,
      text: "BARRA PRINCIPAL",
      size: 2.6,
      align: "left",
      bold: true,
    }
  );

  // Protective Earth (PE) Symbol to the left of main busbar
  const peX = Math.max(24, mainBusMinX - 18);
  addEarthSymbol(primitives, peX, yMainBus + 2);

  // 7. Draw Diferenciales & Branch Circuits
  let circuitCounter = 1;
  let difCounter = 1;

  for (const gp of groupPositions) {
    const { group, centerX, branchXs } = gp;

    if (group.diferencial) {
      const dif = group.diferencial;
      const difCode = `ID-${difCounter++}`;

      // Drop from Main Busbar to Diferencial
      primitives.push(
        {
          kind: "circle",
          layer: "ACOMETIDA_BARRAS",
          cx: centerX,
          cy: yMainBus,
          r: 1.2,
          filled: true,
        },
        {
          kind: "line",
          layer: "ACOMETIDA_BARRAS",
          x1: centerX,
          y1: yMainBus,
          x2: centerX,
          y2: yDifTop,
          strokeWidth: 0.65,
        }
      );

      addRcdSymbol(primitives, centerX, yDifTop, getPoleCount(dif.polos));

      // Diferencial text annotations
      primitives.push(
        {
          kind: "text",
          layer: "TEXTOS",
          x: centerX + 7,
          y: yDifTop + 8.5,
          text: difCode,
          size: 3.1,
          align: "left",
          bold: true,
          highlight: dif.confianza === "alta" ? "none" : dif.confianza,
        },
        {
          kind: "text",
          layer: "TEXTOS",
          x: centerX + 7,
          y: yDifTop + 13.5,
          text: formatBreakerSpec(dif),
          size: 2.9,
          align: "left",
          bold: true,
          highlight: dif.confianza === "alta" ? "none" : dif.confianza,
        },
        {
          kind: "text",
          layer: "TEXTOS",
          x: centerX + 7,
          y: yDifTop + 18.2,
          text: (dif.etiqueta_circuito || "").slice(0, 26),
          size: 2.4,
          align: "left",
        }
      );

      // Line from Diferencial down to Sub-busbar
      primitives.push({
        kind: "line",
        layer: "ACOMETIDA_BARRAS",
        x1: centerX,
        y1: yDifBot,
        x2: centerX,
        y2: ySubBus,
        strokeWidth: 0.65,
      });

      if (group.children.length > 0) {
        const subMinX = Math.min(...branchXs) - 4;
        const subMaxX = Math.max(...branchXs) + 4;

        // Sub-busbar
        primitives.push(
          {
            kind: "line",
            layer: "ACOMETIDA_BARRAS",
            x1: subMinX,
            y1: ySubBus,
            x2: subMaxX,
            y2: ySubBus,
            strokeWidth: 1.0,
          },
          {
            kind: "circle",
            layer: "ACOMETIDA_BARRAS",
            cx: centerX,
            cy: ySubBus,
            r: 1.1,
            filled: true,
          }
        );

        // Draw each child MCB
        group.children.forEach((child, idx) => {
          const bx = branchXs[idx];
          const code = `C${circuitCounter++}`;
          drawCircuitBranch(primitives, child, bx, ySubBus, yMcbTop, yMcbBot, yLoadTip, code);
        });
      } else {
        // Empty differential stub
        primitives.push({
          kind: "text",
          layer: "TEXTOS",
          x: centerX,
          y: ySubBus + 8,
          text: "(Sin circuitos)",
          size: 2.5,
          align: "center",
        });
      }
    } else {
      // Direct branches from Main Busbar (no Diferencial)
      group.children.forEach((child, idx) => {
        const bx = branchXs[idx];
        const code = `C${circuitCounter++}`;
        drawCircuitBranch(primitives, child, bx, yMainBus, yMcbTop, yMcbBot, yLoadTip, code);
      });
    }
  }

  return {
    width,
    height,
    primitives,
    stats: {
      totalBreakers: breakers.length,
      generales: general ? 1 : 0,
      diferenciales: diferenciales.length,
      circuitos: leafBreakers.length,
    },
  };
}

function drawCircuitBranch(
  primitives: CadPrimitive[],
  breaker: Breaker,
  x: number,
  yBus: number,
  yMcbTop: number,
  yMcbBot: number,
  yLoadTip: number,
  code: string
) {
  // Junction dot on busbar + drop line
  primitives.push(
    {
      kind: "circle",
      layer: "ACOMETIDA_BARRAS",
      cx: x,
      cy: yBus,
      r: 1.0,
      filled: true,
    },
    {
      kind: "line",
      layer: "ACOMETIDA_BARRAS",
      x1: x,
      y1: yBus,
      x2: x,
      y2: yMcbTop,
      strokeWidth: 0.45,
    }
  );

  // IEC MCB symbol
  addMcbSymbol(primitives, x, yMcbTop, getPoleCount(breaker.polos), false);

  // Circuit code & specs to the right of the MCB symbol
  const hl = breaker.confianza === "alta" ? "none" : breaker.confianza;
  primitives.push(
    {
      kind: "text",
      layer: "TEXTOS",
      x: x + 4.5,
      y: yMcbTop + 8,
      text: code,
      size: 3.1,
      align: "left",
      bold: true,
      highlight: hl,
    },
    {
      kind: "text",
      layer: "TEXTOS",
      x: x + 4.5,
      y: yMcbTop + 13,
      text: `${breaker.polos} ${breaker.curva ?? ""}${breaker.amperaje_A}A`,
      size: 2.7,
      align: "left",
      bold: true,
      highlight: hl,
    }
  );

  if (breaker.poder_corte_kA) {
    primitives.push({
      kind: "text",
      layer: "TEXTOS",
      x: x + 4.5,
      y: yMcbTop + 17.5,
      text: breaker.poder_corte_kA,
      size: 2.3,
      align: "left",
    });
  }

  // Output feeder down to load arrow
  primitives.push({
    kind: "line",
    layer: "ACOMETIDA_BARRAS",
    x1: x,
    y1: yMcbBot,
    x2: x,
    y2: yLoadTip,
    strokeWidth: 0.45,
  });
  addLoadArrow(primitives, x, yLoadTip);

  // Circuit load label below arrow (wrapped cleanly so columns never collide)
  const labelLines = wrapText(breaker.etiqueta_circuito || code, 14);
  labelLines.forEach((line, idx) => {
    primitives.push({
      kind: "text",
      layer: "TEXTOS",
      x,
      y: yLoadTip + 6 + idx * 4.2,
      text: line,
      size: 2.6,
      align: "center",
      bold: idx === 0,
      highlight: hl,
    });
  });
}

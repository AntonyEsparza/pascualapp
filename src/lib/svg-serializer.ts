import { CadLayer, UnifilarDrawing } from "./layout";

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export interface SvgThemeColors {
  background: string;
  layers: Record<CadLayer, string>;
  mediaHighlight: string;
  ilegibleHighlight: string;
}

export const SVG_LIGHT_THEME: SvgThemeColors = {
  background: "#ffffff",
  layers: {
    ACOMETIDA_BARRAS: "#0f172a",
    SIMBOLOS: "#1e293b",
    TEXTOS: "#0f172a",
    MARCO_CAJETIN: "#334155",
  },
  mediaHighlight: "#d97706",
  ilegibleHighlight: "#dc2626",
};

export const SVG_DARK_THEME: SvgThemeColors = {
  background: "#0f172a",
  layers: {
    ACOMETIDA_BARRAS: "#38bdf8",
    SIMBOLOS: "#facc15",
    TEXTOS: "#f1f5f9",
    MARCO_CAJETIN: "#64748b",
  },
  mediaHighlight: "#fbbf24",
  ilegibleHighlight: "#f87171",
};

/**
 * Serializes a UnifilarDrawing into a standalone, print-ready SVG string
 * with millimeter viewBox dimensions for zero-distortion export to SVG or PDF.
 */
export function serializeDrawingToSvg(
  drawing: UnifilarDrawing,
  theme: SvgThemeColors = SVG_LIGHT_THEME,
  includeHighlights = false
): string {
  const parts: string[] = [];
  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${drawing.width} ${drawing.height}" width="${drawing.width}mm" height="${drawing.height}mm" font-family="Arial, Helvetica, sans-serif">`
  );
  parts.push(
    `<rect x="0" y="0" width="${drawing.width}" height="${drawing.height}" fill="${theme.background}" />`
  );

  for (const p of drawing.primitives) {
    const color = theme.layers[p.layer];
    switch (p.kind) {
      case "line": {
        const dash = p.dashed ? ` stroke-dasharray="1.8 1.2"` : "";
        parts.push(
          `<line x1="${p.x1}" y1="${p.y1}" x2="${p.x2}" y2="${p.y2}" stroke="${color}" stroke-width="${p.strokeWidth ?? 0.45}" stroke-linecap="round"${dash} />`
        );
        break;
      }
      case "rect": {
        const dash = p.dashed ? ` stroke-dasharray="1.8 1.2"` : "";
        parts.push(
          `<rect x="${p.x}" y="${p.y}" width="${p.w}" height="${p.h}" fill="none" stroke="${color}" stroke-width="${p.strokeWidth ?? 0.4}"${dash} />`
        );
        break;
      }
      case "circle": {
        const fill = p.filled ? color : "none";
        parts.push(
          `<circle cx="${p.cx}" cy="${p.cy}" r="${p.r}" fill="${fill}" stroke="${color}" stroke-width="${p.strokeWidth ?? 0.4}" />`
        );
        break;
      }
      case "ellipse": {
        parts.push(
          `<ellipse cx="${p.cx}" cy="${p.cy}" rx="${p.rx}" ry="${p.ry}" fill="none" stroke="${color}" stroke-width="${p.strokeWidth ?? 0.45}" />`
        );
        break;
      }
      case "text": {
        if (!p.text) break;
        const anchor =
          p.align === "center"
            ? "middle"
            : p.align === "right"
            ? "end"
            : "start";
        const weight = p.bold ? "700" : "400";
        let fill = color;
        if (includeHighlights && p.highlight === "media") {
          fill = theme.mediaHighlight;
        } else if (includeHighlights && p.highlight === "ilegible") {
          fill = theme.ilegibleHighlight;
        }
        const transform = p.rotation
          ? ` transform="rotate(${p.rotation} ${p.x} ${p.y})"`
          : "";
        parts.push(
          `<text x="${p.x}" y="${p.y}" fill="${fill}" font-size="${p.size}" font-weight="${weight}" text-anchor="${anchor}"${transform}>${escapeXml(p.text)}</text>`
        );
        break;
      }
    }
  }

  parts.push("</svg>");
  return parts.join("\n");
}

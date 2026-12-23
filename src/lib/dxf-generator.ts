import {
  Colors,
  DxfWriter,
  TextHorizontalAlignment,
  Units,
  point2d,
  point3d,
} from "@tarikjabiri/dxf";
import { UnifilarDrawing } from "./layout";

/**
 * Generates an AutoCAD R2010+ (AC1024) compatible DXF file string
 * organized in standard electrical layers:
 * - ACOMETIDA_BARRAS (Cyan)
 * - SIMBOLOS (Yellow)
 * - TEXTOS (White)
 * - MARCO_CAJETIN (Blue)
 */
export function generateDxfFromDrawing(drawing: UnifilarDrawing): string {
  const dxf = new DxfWriter();
  dxf.setUnits(Units.Millimeters);

  // Register standard layers
  dxf.addLayer("ACOMETIDA_BARRAS", Colors.Cyan, "Continuous");
  dxf.addLayer("SIMBOLOS", Colors.Yellow, "Continuous");
  dxf.addLayer("TEXTOS", Colors.White, "Continuous");
  dxf.addLayer("MARCO_CAJETIN", Colors.Blue, "Continuous");

  const H = drawing.height;
  // Convert top-down Y (SVG/layout mm) to bottom-up Y (AutoCAD WCS mm)
  const flipY = (y: number) => Number((H - y).toFixed(3));
  const round = (v: number) => Number(v.toFixed(3));

  for (const p of drawing.primitives) {
    switch (p.kind) {
      case "line": {
        dxf.addLine(
          point3d(round(p.x1), flipY(p.y1), 0),
          point3d(round(p.x2), flipY(p.y2), 0),
          {
            layerName: p.layer,
          }
        );
        break;
      }

      case "rect": {
        // AutoCAD rectangle as closed LWPolyline
        dxf.addRectangle(
          point2d(round(p.x), flipY(p.y)),
          point2d(round(p.x + p.w), flipY(p.y + p.h)),
          {
            layerName: p.layer,
          }
        );
        break;
      }

      case "circle": {
        dxf.addCircle(
          point3d(round(p.cx), flipY(p.cy), 0),
          round(p.r),
          {
            layerName: p.layer,
          }
        );
        break;
      }

      case "ellipse": {
        const major = Math.max(p.rx, p.ry);
        const minor = Math.min(p.rx, p.ry);
        const ratio = major > 0 ? minor / major : 1;
        const majorVec =
          p.rx >= p.ry ? point3d(round(p.rx), 0, 0) : point3d(0, round(p.ry), 0);
        dxf.addEllipse(
          point3d(round(p.cx), flipY(p.cy), 0),
          majorVec,
          Number(ratio.toFixed(4)),
          0,
          Math.PI * 2,
          {
            layerName: p.layer,
          }
        );
        break;
      }

      case "text": {
        if (!p.text) break;
        const pos = point3d(round(p.x), flipY(p.y), 0);
        const textHeight = round(p.size * 0.85);
        const align =
          p.align === "center"
            ? TextHorizontalAlignment.Center
            : p.align === "right"
            ? TextHorizontalAlignment.Right
            : TextHorizontalAlignment.Left;

        // Clean non-ASCII symbols that older CAD SHX fonts sometimes misrender
        const safeText = p.text
          .replace(/Ø/g, "F")
          .replace(/—/g, "-")
          .replace(/Δ/g, "d");

        dxf.addText(pos, textHeight, safeText, {
          layerName: p.layer,
          horizontalAlignment: align,
          secondAlignmentPoint: align !== TextHorizontalAlignment.Left ? pos : undefined,
          rotation: p.rotation ?? 0,
        });
        break;
      }
    }
  }

  return dxf.stringify();
}

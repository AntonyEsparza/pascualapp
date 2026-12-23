import { NextRequest, NextResponse } from "next/server";
import { buildUnifilarDrawing } from "@/lib/layout";
import { generateDxfFromDrawing } from "@/lib/dxf-generator";
import { Breaker, ProjectMetadata } from "@/lib/types";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      breakers?: Breaker[];
      metadata?: ProjectMetadata;
    };

    const breakers = body.breakers ?? [];
    const metadata: ProjectMetadata = body.metadata ?? {
      nombreProyecto: "Diagrama Unifilar",
      ubicacion: "",
      fecha: new Date().toISOString().slice(0, 10),
      responsable: "",
      tableroNombre: "TG-01",
      tensionSistema: "220V~ 60Hz 1Ø",
      norma: "IEC 60617 / CNE",
    };

    const drawing = buildUnifilarDrawing(breakers, metadata);
    const dxfContent = generateDxfFromDrawing(drawing);

    const safeFileName = (metadata.tableroNombre || "unifilar")
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/gi, "_")
      .replace(/^_+|_+$/g, "");

    return new NextResponse(dxfContent, {
      status: 200,
      headers: {
        "Content-Type": "application/dxf; charset=utf-8",
        "Content-Disposition": `attachment; filename="unifilar_${safeFileName || "tablero"}.dxf"`,
      },
    });
  } catch (err) {
    console.error("Error en /api/export/dxf:", err);
    const message =
      err instanceof Error ? err.message : "Error al generar el archivo DXF.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

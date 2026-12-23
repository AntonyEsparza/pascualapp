import { GoogleGenAI, Type } from "@google/genai";
import { NextRequest, NextResponse } from "next/server";
import { Breaker } from "@/lib/types";

const SYSTEM_INSTRUCTIONS = `Eres un ingeniero eléctrico experto en lectura e inspección de tableros eléctricos residenciales, comerciales e industriales bajo normativa IEC y CNE.
Analiza la fotografía del tablero eléctrico con máximo rigor técnico:
1. Lee estrictamente riel DIN por riel DIN de arriba hacia abajo, y en cada riel de IZQUIERDA A DERECHA.
2. Identifica cada dispositivo modular instalado:
   - "general": Interruptor general / llave principal (usualmente el de mayor amperaje o ubicado al inicio del tablero).
   - "diferencial": Interruptor diferencial / RCCB / ID (reconocible por el botón de prueba "T" o "TEST" y la sensibilidad en mA como 30mA o 300mA).
   - "termomagnetico": Interruptor termomagnético / ITM / MCB (reconocible por la curva B, C o D seguida del amperaje, ej. C16, C20, B10).
   - "otro": Protector contra sobretensiones (SPD), relé, contactor, medidor, etc.
3. Para cada interruptor extrae:
   - id único y corto (ej. "ig-1", "id-1", "c-1", "c-2").
   - polos: cuenta los módulos/palancas acopladas ("1P", "2P", "3P", "4P").
   - amperaje_A: corriente nominal en amperios como número entero (ej. 10, 16, 20, 25, 32, 40, 63).
   - curva: "B", "C", "D" o null (solo aplica a termomagnéticos y llave general termomagnética; null para diferenciales).
   - sensibilidad_mA: 30 o 300 (solo para diferenciales; null para otros).
   - clase_diferencial: "AC", "A", "SI" o null (solo para diferenciales).
   - poder_corte_kA: ej. "6kA", "10kA", "4.5kA" si es visible (el recuadro 6000 = "6kA", 10000 = "10kA"), o null si no se distingue.
   - etiqueta_circuito: lee cualquier etiqueta escrita a mano o impresa debajo/arriba de la llave. Si no hay etiqueta, asigna "Llave General", "Diferencial 1", "Circuito C1", etc.
   - padre_id: infiere la jerarquía eléctrica más probable:
     * La llave general tiene padre_id = null.
     * Los diferenciales tienen padre_id apuntando al id de la llave general (si existe).
     * Los termomagnéticos a la derecha de un diferencial suelen depender de ese diferencial (padre_id = id del diferencial). Si no hay diferencial, apuntan a la llave general.
   - confianza:
     * "alta" si todos los valores se leen con claridad.
     * "media" si algún dato tuvo que inferirse o está parcialmente borroso/con reflejo.
     * "ilegible" si el amperaje, curva o etiqueta no se puede leer con certeza y requiere verificación manual en campo.
4. No inventes interruptores inexistentes. Si hay dudas en un valor, coloca el valor más probable y marca confianza = "media" o "ilegible".`;

const RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    interruptores: {
      type: Type.ARRAY,
      description:
        "Lista ordenada de interruptores detectados de arriba hacia abajo y de izquierda a derecha.",
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          tipo: {
            type: Type.STRING,
            enum: ["general", "diferencial", "termomagnetico", "otro"],
          },
          polos: {
            type: Type.STRING,
            enum: ["1P", "2P", "3P", "4P"],
          },
          amperaje_A: { type: Type.INTEGER },
          curva: {
            type: Type.STRING,
            enum: ["B", "C", "D"],
            nullable: true,
          },
          sensibilidad_mA: {
            type: Type.INTEGER,
            nullable: true,
          },
          clase_diferencial: {
            type: Type.STRING,
            enum: ["AC", "A", "SI"],
            nullable: true,
          },
          poder_corte_kA: {
            type: Type.STRING,
            nullable: true,
          },
          etiqueta_circuito: { type: Type.STRING },
          padre_id: {
            type: Type.STRING,
            nullable: true,
          },
          confianza: {
            type: Type.STRING,
            enum: ["alta", "media", "ilegible"],
          },
        },
        required: [
          "id",
          "tipo",
          "polos",
          "amperaje_A",
          "etiqueta_circuito",
          "confianza",
        ],
      },
    },
    notas_tecnicas: {
      type: Type.STRING,
      description:
        "Observaciones breves sobre reflejos, rieles DIN detectados o recomendaciones de verificación en campo.",
    },
  },
  required: ["interruptores"],
};

export async function POST(req: NextRequest) {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === "tu_api_key_de_gemini_aqui") {
      return NextResponse.json(
        {
          error:
            "No se encontró la variable de entorno GEMINI_API_KEY. Configúrala en .env.local o usa el botón 'Cargar tablero de ejemplo' para probar la aplicación.",
          code: "MISSING_API_KEY",
        },
        { status: 500 }
      );
    }

    const body = await req.json();
    const { imageBase64, mimeType, model } = body as {
      imageBase64?: string;
      mimeType?: string;
      model?: string;
    };

    if (!imageBase64) {
      return NextResponse.json(
        { error: "No se recibió ninguna imagen para analizar." },
        { status: 400 }
      );
    }

    // Strip data URL prefix if present
    const cleanedBase64 = imageBase64.includes(",")
      ? imageBase64.split(",")[1]
      : imageBase64;

    const allowedModels = ["gemini-3.5-flash", "gemini-3.5-flash-lite"];
    const envDefault =
      process.env.GEMINI_VISION_MODEL &&
      allowedModels.includes(process.env.GEMINI_VISION_MODEL)
        ? process.env.GEMINI_VISION_MODEL
        : "gemini-3.5-flash";

    const selectedModel =
      model && allowedModels.includes(model) ? model : envDefault;

    const ai = new GoogleGenAI({ apiKey });

    const runVision = (targetModel: string) =>
      ai.models.generateContent({
        model: targetModel,
        contents: [
          {
            role: "user",
            parts: [
              {
                inlineData: {
                  mimeType: mimeType || "image/jpeg",
                  data: cleanedBase64,
                },
              },
              {
                text: "Analiza este tablero eléctrico siguiendo el orden de rieles DIN de izquierda a derecha y devuelve el JSON estructurado con todos los interruptores detectados y su jerarquía.",
              },
            ],
          },
        ],
        config: {
          systemInstruction: SYSTEM_INSTRUCTIONS,
          responseMimeType: "application/json",
          responseSchema: RESPONSE_SCHEMA,
          temperature: 0.1,
        },
      });

    let activeModel = selectedModel;
    let response;
    try {
      response = await runVision(activeModel);
    } catch (primaryErr) {
      const fallbackModel =
        activeModel === "gemini-3.5-flash"
          ? "gemini-3.5-flash-lite"
          : "gemini-3.5-flash";
      console.warn(
        `Modelo ${activeModel} falló, intentando fallback con ${fallbackModel}:`,
        primaryErr
      );
      activeModel = fallbackModel;
      response = await runVision(activeModel);
    }

    const rawText = response.text;
    if (!rawText) {
      return NextResponse.json(
        { error: "El modelo no devolvió contenido. Intenta con una foto más nítida." },
        { status: 502 }
      );
    }

    const parsed = JSON.parse(rawText) as {
      interruptores: Breaker[];
      notas_tecnicas?: string;
    };

    // Normalize nullable fields to match our strict TypeScript model
    const normalized: Breaker[] = (parsed.interruptores || []).map((item, idx) => ({
      id: item.id || `b-${idx + 1}`,
      tipo: item.tipo || "termomagnetico",
      polos: item.polos || "2P",
      amperaje_A: Number(item.amperaje_A) || 16,
      curva: item.tipo === "diferencial" ? null : item.curva ?? "C",
      sensibilidad_mA:
        item.tipo === "diferencial"
          ? item.sensibilidad_mA === 300
            ? 300
            : 30
          : null,
      clase_diferencial:
        item.tipo === "diferencial" ? item.clase_diferencial ?? "AC" : null,
      poder_corte_kA: item.poder_corte_kA ?? null,
      etiqueta_circuito: item.etiqueta_circuito || `Circuito ${idx + 1}`,
      padre_id: item.padre_id ?? null,
      confianza: item.confianza || "media",
    }));

    return NextResponse.json({
      interruptores: normalized,
      notas_tecnicas: parsed.notas_tecnicas || "",
      modelo_usado: activeModel,
    });
  } catch (err) {
    console.error("Error en /api/analyze:", err);
    const message =
      err instanceof Error ? err.message : "Error inesperado al analizar la imagen.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

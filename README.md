# UnifilarCAD — Generador de Diagramas Unifilares con IA

Aplicación web mobile-first para electricistas e ingenieros eléctricos que convierte fotografías de tableros eléctricos en diagramas unifilares vectoriales editables en **AutoCAD / LibreCAD (DXF)**, **SVG** y **PDF**.

## Funcionalidades

1. **Captura y Carga de Imagen**:
   - Toma fotos directamente desde la cámara del celular (`capture="environment"`) o sube archivos `JPG`, `PNG` o `WEBP`.
   - Herramienta integrada de rotación (`±90°`) y recorte en canvas antes de enviar la imagen al modelo de visión.
2. **Extracción Inteligente con Gemini Vision (Structured Outputs)**:
   - Integración con `@google/genai` (`gemini-2.5-flash` o `gemini-2.5-pro`) usando `responseSchema` estricto.
   - Lee rieles DIN de arriba hacia abajo y de izquierda a derecha, clasificando `general`, `diferencial`, `termomagnetico` y `otro`, infiriendo jerarquía (`padre_id`) y nivel de confianza (`alta`, `media`, `ilegible`).
3. **Editor Interactivo de Validación en Campo**:
   - Resalta en ámbar (`media`) y rojo (`ilegible`) los interruptores que requieren confirmación manual.
   - Permite editar polos, amperaje, curva (`B`/`C`/`D`), sensibilidad (`30`/`300 mA`), clase diferencial (`AC`/`A`/`SI`), poder de corte (`kA`), etiqueta y relación aguas arriba (`padre_id`).
   - Agrega, reordena o elimina llaves manualmente con vista previa SVG en tiempo real.
4. **Visor Unifilar Vectorial (IEC 60617 / CNE)**:
   - Pan & Zoom interactivo sin pérdida de nitidez y modo lámina blanca / fondo AutoCAD.
5. **Exportación Profesional sin Distorsión**:
   - **AutoCAD DXF (R2010+ / AC1024)** con capas estándar: `ACOMETIDA_BARRAS`, `SIMBOLOS`, `TEXTOS` y `MARCO_CAJETIN`. Cada línea, círculo, elipse y texto es una entidad vectorial independiente y editable.
   - **PDF Vectorial** y **SVG** con cajetín técnico configurable.
   - Botón **"Cargar tablero de ejemplo"** para probar todo el flujo inmediatamente sin API key.

## Instalación y Ejecución Local

### 1. Instalar dependencias
```bash
npm install
```

### 2. Configurar `GEMINI_API_KEY`
Copia `.env.example` a `.env.local` y coloca tu clave de [Google AI Studio](https://aistudio.google.com/apikey):

```bash
cp .env.example .env.local
```

Contenido de `.env.local`:
```env
GEMINI_API_KEY=tu_api_key_real_aqui
GEMINI_VISION_MODEL=gemini-2.5-flash
```

> **Nota:** Puedes probar el editor, el visor SVG y la exportación DXF/PDF/SVG sin configurar `GEMINI_API_KEY` haciendo clic en **"Cargar tablero de ejemplo"**.

### 3. Iniciar servidor de desarrollo
```bash
npm run dev
```

Abre [http://localhost:3000](http://localhost:3000) en tu navegador (o desde tu celular en la misma red local).

### 4. Compilar para producción
```bash
npm run build
npm start
```

# Elliott Wave Analyzer

Dashboard de análisis de Ondas de Elliott para BTC, ETH y Oro (XAUUSD).

## Stack

- Next.js 16 (App Router)
- TypeScript
- Tailwind CSS v4 + Shadcn UI
- Canvas-based gráfico de precios
- PWA (Progressive Web App)

## Cómo correr

```bash
yarn dev
```

Abrir [http://localhost:3000](http://localhost:3000).

## PWA

La app es instalable como PWA en desktop y mobile:

- **Desktop Chrome**: aparece el botón "Instalar" en la barra de direcciones.
- **Mobile**: al visitar el sitio, aparece el prompt de "Agregar a pantalla de inicio".
- **Offline**: el service worker cachea los recursos estáticos.

## Estructura del proyecto

```
src/
├── app/
│   ├── layout.tsx          # Layout principal + registro SW
│   ├── page.tsx            # Dashboard principal
│   └── globals.css         # Estilos globales Tailwind
├── components/
│   ├── AssetSelector.tsx    # Selector BTC/ETH/Oro
│   ├── TimeframeSelector.tsx# Selector 1h/4h/1D/1W
│   ├── ElliottSettingsPanel.tsx # Panel de configuración
│   ├── ElliottResults.tsx   # Visualización de resultados
│   └── PriceChart.tsx       # Gráfico canvas con pivotes/ondas/fibs
├── lib/
│   ├── utils.ts
│   └── elliott/
│       ├── types.ts         # Tipos compartidos
│       ├── pivots.ts        # Detección de swing highs/lows
│       ├── fibonacci.ts     # Cálculos de retrocesos y proyecciones
│       ├── countElliott.ts  # Algoritmo de conteo de ondas
│       ├── scoring.ts       # Sistema de puntuación de patrones
│       ├── dataProvider.ts  # Datos mock (conectable a API real)
│       └── index.ts         # Barrel exports
public/
├── manifest.json            # Manifiesto PWA
├── sw.js                    # Service Worker
└── icons/                   # Iconos PWA
```

## Cómo modificar el data provider

### Para usar datos reales

Editar `src/lib/elliott/dataProvider.ts`:

1. Reemplazar `getMockData()` con llamadas a tu API.
2. Mantener el formato `Candle[]`: `{ time, open, high, low, close }`.
3. Ejemplo con fetch:

```ts
export async function getRealData(asset: Asset, timeframe: Timeframe): Promise<Candle[]> {
  const res = await fetch(`https://tu-api.com/candles?symbol=${asset}&tf=${timeframe}`)
  return res.json()
}
```

## Cómo ajustar parámetros

### Pivotes

En `ElliottSettingsPanel`: ajustar profundidad (bajo/medio/alto) y sensibilidad (%).
- **Profundidad**: define cuántas velas a izquierda/derecha se comparan (5/3/2).
- **Sensibilidad**: porcentaje mínimo de cambio entre pivotes consecutivos para conservarlos.

### Fibonacci

En `src/lib/elliott/fibonacci.ts`:
- `FIB_RETRACEMENTS`: niveles de retroceso (default: 0.236, 0.382, 0.5, 0.618, 0.786).
- `FIB_EXTENSIONS`: niveles de extensión (default: 1.272, 1.382, 1.5, 1.618, 2.0, 2.618).

### Scoring

En `src/lib/elliott/scoring.ts`: modificar los puntajes asignados a cada regla de Elliott.

## Reglas del algoritmo MVP

1. Detectar pivotes (swing highs/lows) con ventana configurable.
2. Probar secuencias de 6 pivotes alternados para patrón impulso (1-2-3-4-5).
3. Probar secuencias de 4 pivotes alternados para patrón correctivo (A-B-C).
4. Puntuar cada candidato con reglas básicas:
   - Onda 3 no debe ser la más corta.
   - Onda 2 no debe retroceder >90% de onda 1.
   - Onda 4 no debe solapar onda 1 (en impulso).
   - Relación C/A entre 0.618 y 1.618 (en corrección).
5. Seleccionar el conteo con mayor puntuación.
6. Si ningún conteo supera el umbral, mostrar "No hay claridad suficiente".

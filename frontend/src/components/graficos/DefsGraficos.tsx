import { useId } from "react";

export interface IdsGraficos {
  area: string;      // degradado vertical --graf-1 (opacidad --graf-area) → transparente: área bajo la serie principal
  areaRosa: string;  // degradado vertical --graf-2 (opacidad --graf-area-2) → transparente: área de la serie secundaria
  anillo: string;    // degradado diagonal --c-magenta → --c-violeta
  burbuja: string;   // relleno plano --btn-primario (vía --grad-rosa-a/b)
  brillo: string;    // filtro de brillo (desenfoque + original)
}

export function useIdsGraficos(): IdsGraficos {
  const b = "g" + useId().replace(/[^A-Za-z0-9_-]/g, "");
  return { area: `${b}-area`, areaRosa: `${b}-area-rosa`, anillo: `${b}-anillo`, burbuja: `${b}-burbuja`, brillo: `${b}-brillo` };
}

/** "url(#id)" para fill / stroke / filter. */
export const urlId = (id: string) => `url(#${id})`;

export function DefsGraficos({ ids }: { ids: IdsGraficos }) {
  return (
    <defs>
      <linearGradient id={ids.area} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" style={{ stopColor: "var(--graf-1)", stopOpacity: "var(--graf-area)" }} />
        <stop offset="1" style={{ stopColor: "var(--graf-1)", stopOpacity: 0 }} />
      </linearGradient>
      <linearGradient id={ids.areaRosa} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" style={{ stopColor: "var(--graf-2)", stopOpacity: "var(--graf-area-2)" }} />
        <stop offset="1" style={{ stopColor: "var(--graf-2)", stopOpacity: 0 }} />
      </linearGradient>
      <linearGradient id={ids.anillo} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" style={{ stopColor: "var(--c-magenta)" }} />
        <stop offset="1" style={{ stopColor: "var(--c-violeta)" }} />
      </linearGradient>
      <linearGradient id={ids.burbuja} x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" style={{ stopColor: "var(--grad-rosa-a)" }} />
        <stop offset="1" style={{ stopColor: "var(--grad-rosa-b)" }} />
      </linearGradient>
      <filter id={ids.brillo} x="-50%" y="-50%" width="200%" height="200%">
        <feGaussianBlur stdDeviation="3" result="b" />
        <feMerge>
          <feMergeNode in="b" />
          <feMergeNode in="SourceGraphic" />
        </feMerge>
      </filter>
    </defs>
  );
}

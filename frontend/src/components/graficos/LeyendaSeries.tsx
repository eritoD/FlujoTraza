export interface SerieLeyenda { texto: string; color: string /* "var(--graf-1)" */; trazo?: "solida" | "punteada" }

/** Leyenda horizontal de series (línea sólida o punteada + texto), para la cabecera de un Panel. */
export function LeyendaSeries({ series }: { series: readonly SerieLeyenda[] }) {
  return (
    <ul className="leyenda-series">
      {series.map((s) => (
        <li key={s.texto}>
          <svg viewBox="0 0 24 6" width="24" height="6" aria-hidden="true">
            <line x1="2" y1="3" x2="22" y2="3" style={{ stroke: s.color }} strokeWidth={2} strokeLinecap="round"
                  strokeDasharray={s.trazo === "punteada" ? "0.5 4" : undefined} />
          </svg>
          {s.texto}
        </li>
      ))}
    </ul>
  );
}

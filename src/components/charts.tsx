// Gráficos simples em SVG, sem dependências externas.
// Componentes de servidor (sem estado), seguros para renderizar no servidor.

export type LinePoint = { label: string; value: number };

// Gráfico de linha para a evolução da nota (0–100%).
export function LineChart({
  points,
  passingScore,
  height = 180,
  width = 560,
}: {
  points: LinePoint[];
  passingScore?: number;
  height?: number;
  width?: number;
}) {
  const padding = { top: 12, right: 12, bottom: 28, left: 32 };
  const innerW = width - padding.left - padding.right;
  const innerH = height - padding.top - padding.bottom;

  const max = 100;
  const min = 0;

  const x = (i: number) =>
    padding.left +
    (points.length <= 1 ? innerW / 2 : (i / (points.length - 1)) * innerW);
  const y = (v: number) =>
    padding.top + innerH - ((v - min) / (max - min)) * innerH;

  const path = points
    .map((p, i) => `${i === 0 ? "M" : "L"} ${x(i).toFixed(1)} ${y(p.value).toFixed(1)}`)
    .join(" ");

  const gridLines = [0, 25, 50, 75, 100];

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="w-full"
      role="img"
      aria-label="Evolução da nota ao longo do tempo"
    >
      {/* Grelha horizontal */}
      {gridLines.map((g) => (
        <g key={g}>
          <line
            x1={padding.left}
            x2={width - padding.right}
            y1={y(g)}
            y2={y(g)}
            stroke="#e2e8f0"
            strokeWidth={1}
          />
          <text x={4} y={y(g) + 4} fontSize={10} fill="#94a3b8">
            {g}
          </text>
        </g>
      ))}

      {/* Linha da nota mínima */}
      {passingScore !== undefined && (
        <line
          x1={padding.left}
          x2={width - padding.right}
          y1={y(passingScore)}
          y2={y(passingScore)}
          stroke="#f59e0b"
          strokeWidth={1}
          strokeDasharray="4 3"
        />
      )}

      {/* Linha da série */}
      {points.length > 1 && (
        <path d={path} fill="none" stroke="#0284c7" strokeWidth={2} />
      )}

      {/* Pontos */}
      {points.map((p, i) => (
        <g key={i}>
          <circle cx={x(i)} cy={y(p.value)} r={3.5} fill="#0284c7" />
          <text
            x={x(i)}
            y={height - 8}
            fontSize={9}
            fill="#94a3b8"
            textAnchor="middle"
          >
            {p.label}
          </text>
        </g>
      ))}
    </svg>
  );
}

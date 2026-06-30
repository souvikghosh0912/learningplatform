"use client";

import type { VisualizationBlock } from "../types";

const PALETTE = ["#5a4fcf", "#e0a82e", "#2f9e7f", "#d1495b", "#3d348b", "#118ab2"];

export default function VisualizationRenderer({
  block,
}: {
  block: VisualizationBlock;
}) {
  return (
    <div className="flex flex-col gap-3">
      {block.title && (
        <h3 className="font-display text-lg font-semibold tracking-tight text-ink">
          {block.title}
        </h3>
      )}
      <div>{renderBody(block)}</div>
    </div>
  );
}

function renderBody(block: VisualizationBlock) {
  try {
    switch (block.type) {
      case "chart":
        return <Chart data={block.data} />;
      case "diagram":
        return <Diagram data={block.data} />;
      case "timeline":
        return <Timeline data={block.data} />;
      case "mindmap":
        return <MindMap data={block.data} />;
      case "table":
        return <Table data={block.data} />;
      case "card":
        return <Cards data={block.data} />;
      case "flow":
        return <Flow data={block.data} />;
      default:
        return <Raw data={block} />;
    }
  } catch {
    return <Raw data={block} />;
  }
}

/* ── Chart: line / bar / pie / area ───────────────────────────── */
function Chart({ data }: { data: any }) {
  const type = data?.chartType ?? "bar";
  const labels: string[] = data?.labels ?? [];
  const datasets = (data?.datasets ?? []).map((d: any, i: number) => ({
    ...d,
    color: d.color || PALETTE[i % PALETTE.length],
  }));

  if (type === "pie") return <PieChart labels={labels} dataset={datasets[0]} />;

  const W = 520;
  const H = 280;
  const pad = { t: 16, r: 16, b: 34, l: 38 };
  const innerW = W - pad.l - pad.r;
  const innerH = H - pad.t - pad.b;
  const allValues = datasets.flatMap((d: any) => d.data as number[]);
  const max = Math.max(1, ...allValues);
  const x = (i: number) =>
    pad.l + (labels.length <= 1 ? innerW / 2 : (i / (labels.length - 1)) * innerW);
  const y = (v: number) => pad.t + innerH - (v / max) * innerH;
  const gridY = [0, 0.25, 0.5, 0.75, 1];

  return (
    <div className="rounded-2xl border border-line bg-surface p-3 shadow-card">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img">
        {gridY.map((g, i) => (
          <g key={i}>
            <line
              x1={pad.l}
              x2={W - pad.r}
              y1={pad.t + innerH - g * innerH}
              y2={pad.t + innerH - g * innerH}
              stroke="#e6e2d9"
              strokeWidth={1}
            />
            <text x={pad.l - 8} y={pad.t + innerH - g * innerH + 4} textAnchor="end" fontSize="10" fill="#74717b">
              {Math.round(max * g)}
            </text>
          </g>
        ))}

        {type === "bar"
          ? datasets.map((ds: any, di: number) => {
              const groupW = innerW / Math.max(1, labels.length);
              const barW = Math.min(34, (groupW * 0.7) / datasets.length);
              return labels.map((_, li) => {
                const v = ds.data[li] ?? 0;
                const bx =
                  pad.l + li * groupW + groupW / 2 - (datasets.length * barW) / 2 + di * barW;
                return (
                  <rect
                    key={`${di}-${li}`}
                    x={bx}
                    y={y(v)}
                    width={barW - 2}
                    height={pad.t + innerH - y(v)}
                    rx={3}
                    fill={ds.color}
                    opacity={0.92}
                  />
                );
              });
            })
          : datasets.map((ds: any, di: number) => {
              const points = ds.data.map((v: number, i: number) => `${x(i)},${y(v)}`).join(" ");
              const areaPath = `M ${x(0)},${pad.t + innerH} L ${ds.data
                .map((v: number, i: number) => `${x(i)},${y(v)}`)
                .join(" L ")} L ${x(ds.data.length - 1)},${pad.t + innerH} Z`;
              return (
                <g key={di}>
                  {type === "area" && <path d={areaPath} fill={ds.color} opacity={0.14} />}
                  <polyline points={points} fill="none" stroke={ds.color} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
                  {ds.data.map((v: number, i: number) => (
                    <circle key={i} cx={x(i)} cy={y(v)} r={3.5} fill="#fff" stroke={ds.color} strokeWidth={2} />
                  ))}
                </g>
              );
            })}

        {labels.map((label, i) => (
          <text key={i} x={x(i)} y={H - 12} textAnchor="middle" fontSize="10" fill="#74717b">
            {label}
          </text>
        ))}
      </svg>
      <Legend datasets={datasets} />
    </div>
  );
}

function PieChart({ labels, dataset }: { labels: string[]; dataset: any }) {
  const values: number[] = dataset?.data ?? [];
  const total = values.reduce((a, b) => a + b, 0) || 1;
  const cx = 110;
  const cy = 110;
  const r = 92;
  let angle = -Math.PI / 2;

  return (
    <div className="flex flex-wrap items-center gap-6 rounded-2xl border border-line bg-surface p-4 shadow-card">
      <svg viewBox="0 0 220 220" className="h-44 w-44">
        {values.map((v, i) => {
          const slice = (v / total) * Math.PI * 2;
          const x1 = cx + r * Math.cos(angle);
          const y1 = cy + r * Math.sin(angle);
          angle += slice;
          const x2 = cx + r * Math.cos(angle);
          const y2 = cy + r * Math.sin(angle);
          const large = slice > Math.PI ? 1 : 0;
          return (
            <path
              key={i}
              d={`M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${large} 1 ${x2} ${y2} Z`}
              fill={PALETTE[i % PALETTE.length]}
              stroke="#fff"
              strokeWidth={2}
            />
          );
        })}
        <circle cx={cx} cy={cy} r={46} fill="#fff" />
      </svg>
      <div className="flex flex-col gap-1.5">
        {labels.map((label, i) => (
          <div key={i} className="flex items-center gap-2 text-sm">
            <span className="h-3 w-3 rounded-sm" style={{ background: PALETTE[i % PALETTE.length] }} />
            <span className="text-ink">{label}</span>
            <span className="text-muted">{Math.round(((values[i] ?? 0) / total) * 100)}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function Legend({ datasets }: { datasets: any[] }) {
  if (datasets.length <= 1) return null;
  return (
    <div className="mt-1 flex flex-wrap gap-3 px-1">
      {datasets.map((ds, i) => (
        <span key={i} className="flex items-center gap-1.5 text-xs text-muted">
          <span className="h-2.5 w-2.5 rounded-sm" style={{ background: ds.color }} />
          {ds.label}
        </span>
      ))}
    </div>
  );
}

/* ── Diagram: positioned nodes + edges ────────────────────────── */
function Diagram({ data }: { data: any }) {
  const nodes: any[] = data?.nodes ?? [];
  const edges: any[] = data?.edges ?? [];
  const maxX = Math.max(200, ...nodes.map((n) => n.x ?? 0)) + 120;
  const maxY = Math.max(120, ...nodes.map((n) => n.y ?? 0)) + 80;
  const byId = (id: string) => nodes.find((n) => String(n.id) === String(id));

  return (
    <div className="overflow-x-auto rounded-2xl border border-line bg-surface p-3 shadow-card scroll-slim">
      <svg viewBox={`0 0 ${maxX} ${maxY}`} className="w-full" style={{ minWidth: 320 }}>
        <defs>
          <marker id="arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
            <path d="M0,0 L8,4 L0,8 Z" fill="#5a4fcf" />
          </marker>
        </defs>
        {edges.map((e, i) => {
          const from = byId(e.from);
          const to = byId(e.to);
          if (!from || !to) return null;
          const x1 = (from.x ?? 0) + 50;
          const y1 = (from.y ?? 0) + 18;
          const x2 = (to.x ?? 0) + 50;
          const y2 = (to.y ?? 0) + 18;
          const mx = (x1 + x2) / 2;
          const my = (y1 + y2) / 2;
          return (
            <g key={i}>
              <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#c9c3d8" strokeWidth={1.75} markerEnd="url(#arrow)" />
              {e.label && (
                <text x={mx} y={my - 5} textAnchor="middle" fontSize="10" fill="#74717b">
                  {e.label}
                </text>
              )}
            </g>
          );
        })}
        {nodes.map((n, i) => (
          <g key={i}>
            <rect x={n.x ?? 0} y={n.y ?? 0} width={100} height={36} rx={9} fill="#ece9fb" stroke="#5a4fcf" strokeWidth={1.5} />
            <text x={(n.x ?? 0) + 50} y={(n.y ?? 0) + 22} textAnchor="middle" fontSize="11" fontWeight="600" fill="#3d348b">
              {n.label}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}

/* ── Timeline ─────────────────────────────────────────────────── */
function Timeline({ data }: { data: any }) {
  const events: any[] = data?.events ?? [];
  return (
    <ol className="relative ml-3 border-l-2 border-line">
      {events.map((e, i) => (
        <li key={i} className="relative mb-5 pl-6 last:mb-0">
          <span className="absolute -left-[9px] top-1 h-4 w-4 rounded-full border-2 border-violet bg-paper" />
          <div className="rounded-xl border border-line bg-surface p-3 shadow-card">
            <div className="flex items-baseline gap-2">
              <span className="rounded-md bg-ink px-2 py-0.5 font-display text-xs font-bold text-paper">
                {e.date}
              </span>
              <span className="font-display text-sm font-semibold text-ink">{e.title}</span>
            </div>
            {e.description && <p className="mt-1.5 text-sm leading-relaxed text-muted">{e.description}</p>}
          </div>
        </li>
      ))}
    </ol>
  );
}

/* ── Mind map ─────────────────────────────────────────────────── */
function MindMap({ data }: { data: any }) {
  const central = data?.central ?? "Topic";
  const branches: any[] = data?.branches ?? [];
  return (
    <div className="rounded-2xl border border-line bg-surface p-4 shadow-card">
      <div className="mb-4 flex justify-center">
        <span className="rounded-xl bg-violet px-4 py-2 font-display text-base font-bold text-white shadow-lift">
          {central}
        </span>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {branches.map((b, i) => (
          <div key={i} className="rounded-xl border border-line bg-paper/50 p-3">
            <div className="mb-2 flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: PALETTE[i % PALETTE.length] }} />
              <span className="font-display text-sm font-semibold text-ink">{b.label}</span>
            </div>
            <ul className="flex flex-col gap-1 pl-4">
              {(b.children ?? []).map((c: string, ci: number) => (
                <li key={ci} className="list-disc text-sm text-muted marker:text-violet">
                  {c}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ── Table ────────────────────────────────────────────────────── */
function Table({ data }: { data: any }) {
  const headers: string[] = data?.headers ?? [];
  const rows: any[][] = data?.rows ?? [];
  return (
    <div className="overflow-x-auto rounded-2xl border border-line bg-surface shadow-card scroll-slim">
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr className="bg-ink text-paper">
            {headers.map((h, i) => (
              <th key={i} className="px-4 py-2.5 text-left font-display font-semibold first:rounded-tl-2xl last:rounded-tr-2xl">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, ri) => (
            <tr key={ri} className="border-t border-line even:bg-paper/40">
              {row.map((cell, ci) => (
                <td key={ci} className={`px-4 py-2.5 ${ci === 0 ? "font-medium text-ink" : "text-muted"}`}>
                  {String(cell)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ── Cards ────────────────────────────────────────────────────── */
function Cards({ data }: { data: any }) {
  const cards: any[] = data?.cards ?? [];
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {cards.map((c, i) => (
        <div key={i} className="rounded-2xl border border-line bg-surface p-4 shadow-card transition hover:shadow-lift">
          <div className="mb-2 flex items-center gap-2">
            {c.icon && <span className="text-xl leading-none">{c.icon}</span>}
            <span className="font-display text-sm font-semibold text-ink">{c.title}</span>
          </div>
          <p className="text-sm leading-relaxed text-muted">{c.content}</p>
        </div>
      ))}
    </div>
  );
}

/* ── Flow ─────────────────────────────────────────────────────── */
function Flow({ data }: { data: any }) {
  const steps: any[] = data?.steps ?? [];
  return (
    <div className="flex flex-col gap-0">
      {steps.map((s, i) => (
        <div key={i} className="flex gap-3">
          <div className="flex flex-col items-center">
            <span className="flex h-9 w-9 flex-none items-center justify-center rounded-xl bg-violet font-display text-sm font-bold text-white shadow-card">
              {s.number ?? i + 1}
            </span>
            {i < steps.length - 1 && <span className="my-1 w-0.5 flex-1 bg-line" />}
          </div>
          <div className={`pb-5 ${i === steps.length - 1 ? "pb-0" : ""}`}>
            <p className="font-display text-sm font-semibold text-ink">{s.title}</p>
            {s.description && <p className="mt-0.5 text-sm leading-relaxed text-muted">{s.description}</p>}
          </div>
        </div>
      ))}
    </div>
  );
}

/* ── Fallback ─────────────────────────────────────────────────── */
function Raw({ data }: { data: any }) {
  return (
    <pre className="overflow-x-auto rounded-xl border border-line bg-paper p-3 font-mono text-xs text-muted scroll-slim">
      {JSON.stringify(data, null, 2)}
    </pre>
  );
}

import { useId, useState } from 'react';

const pickTickIndices = (len, maxTicks = 6) => {
  if (len <= 0) return [];
  if (len <= maxTicks) return Array.from({ length: len }, (_, i) => i);
  const step = Math.ceil((len - 1) / (maxTicks - 1));
  const indices = [];
  for (let i = 0; i < len; i += step) {
    indices.push(i);
  }
  if (indices[indices.length - 1] !== len - 1) {
    indices[indices.length - 1] = len - 1;
  }
  return indices;
};

/**
 * Interactive 7-day Daily Task Completion Velocity Bar Chart.
 */
export const DailyVelocityBarChart = ({ data = [] }) => {
  const [hoveredIdx, setHoveredIdx] = useState(null);
  const maxCompleted = Math.max(1, ...data.map((d) => d.completed || 0));

  return (
    <div className="relative">
      <div className="grid grid-cols-7 gap-2 sm:gap-3 items-end h-44 pt-6 pb-1">
        {data.map((day, idx) => {
          const heightPct = day.completed > 0 ? Math.max(12, Math.round((day.completed / maxCompleted) * 100)) : 4;
          const isHovered = hoveredIdx === idx;
          return (
            <div
              key={day.dateKey}
              className="relative flex flex-col items-center h-full justify-end group"
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
            >
              {isHovered && (
                <div className="absolute -top-2 left-1/2 -translate-x-1/2 -translate-y-full bg-slate-900 text-white text-[11px] px-2.5 py-1.5 rounded-lg shadow-lg whitespace-nowrap z-20 pointer-events-none">
                  <div className="font-bold">{day.dayShort}, {day.dateLabel}</div>
                  <div className="text-emerald-300">{day.completed} completed</div>
                  <div className="text-slate-300">{day.created} created</div>
                </div>
              )}

              <span className={`text-[11px] font-bold mb-1 tabular-nums ${day.completed > 0 ? 'text-slate-800' : 'text-slate-300'}`}>
                {day.completed}
              </span>

              <div className="w-full max-w-[38px] h-28 bg-slate-100 rounded-lg flex items-end p-0.5 overflow-hidden">
                <div
                  className={`w-full rounded-md transition-all duration-300 ${
                    day.completed > 0
                      ? isHovered
                        ? 'bg-[#D33E31]'
                        : day.isToday
                          ? 'bg-[#E44332]'
                          : 'bg-emerald-500'
                      : 'bg-slate-200/70'
                  }`}
                  style={{ height: `${heightPct}%` }}
                />
              </div>

              <div className="mt-2 text-center leading-tight">
                <span className={`block text-[11px] font-bold ${day.isToday ? 'text-[#E44332]' : 'text-slate-700'}`}>
                  {day.isToday ? 'Today' : day.dayShort}
                </span>
                <span className="block text-[10px] text-slate-400">
                  {day.dateLabel}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

/**
 * Interactive SVG Line/Area Chart for Completion Count Trend or Completion Rate (%) Trend.
 */
export const TrendLineChart = ({
  data = [],
  valueKey = 'completed',
  color = '#10B981',
  unit = '',
  maxDomain = null,
  emptyMessage = 'No trend data in the selected range.',
}) => {
  const [hoveredIdx, setHoveredIdx] = useState(null);
  const rawId = useId();
  const gradId = `trend-area-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;

  if (!data || data.length === 0) {
    return (
      <div className="h-52 flex items-center justify-center text-xs text-slate-400 bg-slate-50 rounded-xl border border-dashed border-slate-200">
        {emptyMessage}
      </div>
    );
  }

  const width = 560;
  const height = 210;
  const padLeft = 36;
  const padRight = 16;
  const padTop = 18;
  const padBottom = 34;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const rawMax = Math.max(...data.map((d) => d[valueKey] || 0));
  const yMax = maxDomain !== null ? maxDomain : Math.max(2, Math.ceil(rawMax * 1.2));
  const yTicks = [0, Math.round(yMax / 2), yMax];

  const coords = data.map((d, idx) => {
    const x =
      data.length === 1
        ? padLeft + plotW / 2
        : padLeft + (idx / (data.length - 1)) * plotW;
    const val = d[valueKey] || 0;
    const ratio = yMax > 0 ? Math.min(1, Math.max(0, val / yMax)) : 0;
    const y = padTop + plotH - ratio * plotH;
    return { x, y, val, item: d };
  });

  const linePath = coords
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');
  const areaPath =
    coords.length > 0
      ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`
      : '';

  const xTickIndices = pickTickIndices(data.length, 6);
  const hovered = hoveredIdx !== null ? coords[hoveredIdx] : null;

  return (
    <div className="relative w-full">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-52 overflow-visible select-none">
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.24" />
            <stop offset="100%" stopColor={color} stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {/* Horizontal Grid & Y Labels */}
        {yTicks.map((tick, idx) => {
          const y = padTop + plotH - (yMax > 0 ? (tick / yMax) * plotH : 0);
          return (
            <g key={idx}>
              <line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                stroke="#E2E8F0"
                strokeDasharray="3 3"
                strokeWidth="1"
              />
              <text
                x={padLeft - 8}
                y={y + 4}
                textAnchor="end"
                className="fill-slate-400 text-[10px] font-medium"
              >
                {tick}{unit}
              </text>
            </g>
          );
        })}

        {/* Area & Line */}
        {areaPath && <path d={areaPath} fill={`url(#${gradId})`} />}
        {linePath && (
          <path
            d={linePath}
            fill="none"
            stroke={color}
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {/* Hover Vertical Guide */}
        {hovered && (
          <line
            x1={hovered.x}
            y1={padTop}
            x2={hovered.x}
            y2={padTop + plotH}
            stroke="#CBD5E1"
            strokeDasharray="2 2"
            strokeWidth="1.5"
          />
        )}

        {/* Data Points + Hit Targets */}
        {coords.map((p, idx) => {
          const isHovered = hoveredIdx === idx;
          return (
            <g key={p.item.key}>
              {(data.length <= 24 || isHovered) && (
                <circle
                  cx={p.x}
                  cy={p.y}
                  r={isHovered ? 5 : 3}
                  fill={isHovered ? color : '#FFFFFF'}
                  stroke={color}
                  strokeWidth="2"
                />
              )}
              <rect
                x={p.x - Math.max(8, plotW / Math.max(data.length * 2, 1))}
                y={padTop}
                width={Math.max(16, plotW / Math.max(data.length, 1))}
                height={plotH}
                fill="transparent"
                className="cursor-pointer"
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
              />
            </g>
          );
        })}

        {/* X Axis Labels */}
        {xTickIndices.map((idx) => (
          <text
            key={idx}
            x={coords[idx].x}
            y={height - 8}
            textAnchor="middle"
            className="fill-slate-400 text-[10px] font-medium"
          >
            {data[idx].shortLabel}
          </text>
        ))}
      </svg>

      {hovered && (
        <div
          className="pointer-events-none absolute top-1 bg-slate-900 text-white text-[11px] px-2.5 py-1.5 rounded-lg shadow-lg whitespace-nowrap z-20"
          style={{
            left: `${Math.min(82, Math.max(18, (hovered.x / width) * 100))}%`,
            transform: 'translateX(-50%)',
          }}
        >
          <div className="font-bold text-slate-200">{hovered.item.label}</div>
          <div className="font-semibold">
            {valueKey === 'completionRate'
              ? `Rate: ${hovered.val}% (${hovered.item.cumulativeCompleted}/${hovered.item.cumulativeTotal})`
              : `${hovered.val} task${hovered.val === 1 ? '' : 's'} completed`}
          </div>
        </div>
      )}
    </div>
  );
};

/**
 * Interactive Grouped Bar Chart comparing Tasks Created vs Tasks Completed.
 */
export const CreatedVsCompletedChart = ({
  data = [],
  emptyMessage = 'No task activity in the selected range.',
}) => {
  const [hoveredIdx, setHoveredIdx] = useState(null);

  if (!data || data.length === 0) {
    return (
      <div className="h-52 flex items-center justify-center text-xs text-slate-400 bg-slate-50 rounded-xl border border-dashed border-slate-200">
        {emptyMessage}
      </div>
    );
  }

  const width = 560;
  const height = 210;
  const padLeft = 34;
  const padRight = 14;
  const padTop = 18;
  const padBottom = 34;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const rawMax = Math.max(
    1,
    ...data.map((d) => Math.max(d.created || 0, d.completed || 0))
  );
  const yMax = Math.max(2, Math.ceil(rawMax * 1.15));
  const yTicks = [0, Math.round(yMax / 2), yMax];

  const groupW = plotW / data.length;
  const barW = Math.max(4, Math.min(18, groupW * 0.3));
  const xTickIndices = pickTickIndices(data.length, 6);
  const hovered = hoveredIdx !== null ? data[hoveredIdx] : null;
  const hoveredX = hoveredIdx !== null ? padLeft + (hoveredIdx + 0.5) * groupW : 0;

  return (
    <div className="relative w-full">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-52 overflow-visible select-none">
        {yTicks.map((tick, idx) => {
          const y = padTop + plotH - (yMax > 0 ? (tick / yMax) * plotH : 0);
          return (
            <g key={idx}>
              <line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                stroke="#E2E8F0"
                strokeDasharray="3 3"
                strokeWidth="1"
              />
              <text
                x={padLeft - 8}
                y={y + 4}
                textAnchor="end"
                className="fill-slate-400 text-[10px] font-medium"
              >
                {tick}
              </text>
            </g>
          );
        })}

        {data.map((d, idx) => {
          const centerX = padLeft + (idx + 0.5) * groupW;
          const createdH = d.created > 0 ? Math.max(3, (d.created / yMax) * plotH) : 0;
          const completedH = d.completed > 0 ? Math.max(3, (d.completed / yMax) * plotH) : 0;
          const isHovered = hoveredIdx === idx;

          return (
            <g
              key={d.key}
              className="cursor-pointer"
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
            >
              {isHovered && (
                <rect
                  x={padLeft + idx * groupW}
                  y={padTop}
                  width={groupW}
                  height={plotH}
                  fill="#F1F5F9"
                  rx="4"
                />
              )}
              <rect
                x={centerX - barW - 1.5}
                y={padTop + plotH - createdH}
                width={barW}
                height={createdH}
                rx="3"
                fill={isHovered ? '#475569' : '#94A3B8'}
              />
              <rect
                x={centerX + 1.5}
                y={padTop + plotH - completedH}
                width={barW}
                height={completedH}
                rx="3"
                fill={isHovered ? '#059669' : '#10B981'}
              />
              <rect
                x={padLeft + idx * groupW}
                y={padTop}
                width={groupW}
                height={plotH}
                fill="transparent"
              />
            </g>
          );
        })}

        {xTickIndices.map((idx) => (
          <text
            key={idx}
            x={padLeft + (idx + 0.5) * groupW}
            y={height - 8}
            textAnchor="middle"
            className="fill-slate-400 text-[10px] font-medium"
          >
            {data[idx].shortLabel}
          </text>
        ))}
      </svg>

      {hovered && (
        <div
          className="pointer-events-none absolute top-1 bg-slate-900 text-white text-[11px] px-2.5 py-1.5 rounded-lg shadow-lg whitespace-nowrap z-20"
          style={{
            left: `${Math.min(82, Math.max(18, (hoveredX / width) * 100))}%`,
            transform: 'translateX(-50%)',
          }}
        >
          <div className="font-bold text-slate-200">{hovered.label}</div>
          <div className="text-slate-300">Created: {hovered.created}</div>
          <div className="text-emerald-300">Completed: {hovered.completed}</div>
          <div className={hovered.netChange > 0 ? 'text-amber-300' : 'text-emerald-300'}>
            Net backlog: {hovered.netChange > 0 ? `+${hovered.netChange}` : hovered.netChange}
          </div>
        </div>
      )}
    </div>
  );
};

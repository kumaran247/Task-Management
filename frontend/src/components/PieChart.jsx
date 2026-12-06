import { useId, useState } from 'react';

const formatSlicePct = (value, total) => {
  if (!total || total <= 0) return '0%';
  const raw = Math.round(((value || 0) / total) * 1000) / 10;
  return Number.isInteger(raw) ? `${raw}%` : `${raw.toFixed(1)}%`;
};

const PieChart = ({
  data = [],
  title = '',
  size = 180,
  donut = true,
  innerRadiusRatio = 0.62,
  showLegend = true,
  centerLabel = 'Total',
  onSliceClick = null,
}) => {
  const [hoveredIndex, setHoveredIndex] = useState(null);
  const rawId = useId();
  const chartUid = rawId.replace(/[^a-zA-Z0-9_-]/g, '');

  const totalValue = data.reduce((sum, item) => sum + (item.value || 0), 0);

  const polarToCartesian = (centerX, centerY, radius, angleInDegrees) => {
    const angleInRadians = ((angleInDegrees - 90) * Math.PI) / 180.0;
    return {
      x: centerX + radius * Math.cos(angleInRadians),
      y: centerY + radius * Math.sin(angleInRadians),
    };
  };

  const describeArc = (x, y, radius, innerRadius, startAngle, endAngle) => {
    if (endAngle - startAngle >= 359.99) {
      endAngle = 359.99;
    }

    const start = polarToCartesian(x, y, radius, endAngle);
    const end = polarToCartesian(x, y, radius, startAngle);
    const largeArcFlag = endAngle - startAngle <= 180 ? '0' : '1';

    if (!donut || innerRadius <= 0) {
      return [
        'M', x, y,
        'L', start.x, start.y,
        'A', radius, radius, 0, largeArcFlag, 0, end.x, end.y,
        'Z',
      ].join(' ');
    }

    const innerStart = polarToCartesian(x, y, innerRadius, endAngle);
    const innerEnd = polarToCartesian(x, y, innerRadius, startAngle);

    return [
      'M', start.x, start.y,
      'A', radius, radius, 0, largeArcFlag, 0, end.x, end.y,
      'L', innerEnd.x, innerEnd.y,
      'A', innerRadius, innerRadius, 0, largeArcFlag, 1, innerStart.x, innerStart.y,
      'Z',
    ].join(' ');
  };

  const center = size / 2;
  const radius = (size / 2) * 0.88;
  const innerRadius = donut ? radius * innerRadiusRatio : 0;

  let cumulativeAngle = 0;
  const slices = data.map((item, idx) => {
    const value = item.value || 0;
    const pctText =
      typeof item.percentage === 'number'
        ? (Number.isInteger(item.percentage) ? `${item.percentage}%` : `${item.percentage.toFixed(1)}%`)
        : formatSlicePct(value, totalValue);
    const angle = totalValue > 0 ? (value / totalValue) * 360 : 0;
    const startAngle = cumulativeAngle;
    const endAngle = cumulativeAngle + angle;
    cumulativeAngle += angle;

    return {
      ...item,
      pctText,
      startAngle,
      endAngle,
      path: value > 0 ? describeArc(center, center, radius, innerRadius, startAngle, endAngle) : '',
      index: idx,
    };
  });

  const activeSlice = hoveredIndex !== null ? slices[hoveredIndex] : null;
  const gradId = (idx) => `pie-${chartUid}-grad-${idx}`;
  const shadowId = `pie-${chartUid}-shadow`;

  return (
    <div className="flex flex-col sm:flex-row items-center justify-between gap-6">
      {/* SVG Chart */}
      <div className="relative shrink-0 flex items-center justify-center" style={{ width: size, height: size }}>
        {totalValue === 0 ? (
          <div className="flex flex-col items-center justify-center text-center p-4">
            <div className="w-28 h-28 rounded-full border-4 border-dashed border-slate-200 flex items-center justify-center">
              <span className="text-xs font-medium text-slate-400">No Data</span>
            </div>
          </div>
        ) : (
          <>
            <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="overflow-visible">
              <defs>
                {data.map((item, idx) => (
                  <linearGradient
                    key={gradId(idx)}
                    id={gradId(idx)}
                    x1="0%"
                    y1="0%"
                    x2="100%"
                    y2="100%"
                  >
                    <stop offset="0%" stopColor={item.gradient ? item.gradient[0] : item.color} />
                    <stop offset="100%" stopColor={item.gradient ? item.gradient[1] : item.color} />
                  </linearGradient>
                ))}
                <filter id={shadowId} x="-20%" y="-20%" width="140%" height="140%">
                  <feDropShadow dx="0" dy="4" stdDeviation="4" floodOpacity="0.15" />
                </filter>
              </defs>

              {slices.map((slice, idx) => {
                if (slice.value === 0) return null;
                const isHovered = hoveredIndex === idx;
                return (
                  <path
                    key={idx}
                    d={slice.path}
                    fill={`url(#${gradId(idx)})`}
                    stroke="currentColor"
                    className="text-white transition-transform duration-200 cursor-pointer"
                    strokeWidth={isHovered ? 3 : 2}
                    style={{
                      transformOrigin: `${center}px ${center}px`,
                      transform: isHovered ? 'scale(1.04)' : 'scale(1)',
                      filter: isHovered ? `url(#${shadowId})` : 'none',
                    }}
                    onMouseEnter={() => setHoveredIndex(idx)}
                    onMouseLeave={() => setHoveredIndex(null)}
                    onClick={() => onSliceClick && onSliceClick(slice)}
                  >
                    <title>{`${slice.label}: ${slice.value} task${slice.value === 1 ? '' : 's'} (${slice.pctText})`}</title>
                  </path>
                );
              })}
            </svg>

            {/* Center Donut Hole Text */}
            {donut ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center px-3">
                <span className="text-2xl font-extrabold text-slate-800 leading-tight">
                  {activeSlice ? activeSlice.value : totalValue}
                </span>
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 truncate max-w-[96px]">
                  {activeSlice ? activeSlice.label : centerLabel}
                </span>
                {activeSlice && (
                  <span className="text-[11px] font-bold text-[#E44332] mt-0.5">
                    {activeSlice.pctText}
                  </span>
                )}
              </div>
            ) : (
              activeSlice && (
                <div className="pointer-events-none absolute -top-2 left-1/2 -translate-x-1/2 -translate-y-full bg-slate-900 text-white text-[11px] font-semibold px-2.5 py-1 rounded-lg shadow-md whitespace-nowrap z-10">
                  {activeSlice.label}: {activeSlice.value} ({activeSlice.pctText})
                </div>
              )
            )}
          </>
        )}
      </div>

      {/* Legend & Breakdown */}
      {showLegend && (
        <div className="flex-1 w-full space-y-2">
          {title && (
            <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
              {title}
            </h4>
          )}
          {slices.map((slice, idx) => {
            const isHovered = hoveredIndex === idx;
            const clickable = Boolean(onSliceClick && slice.value > 0);
            return (
              <button
                key={idx}
                type="button"
                onMouseEnter={() => setHoveredIndex(idx)}
                onMouseLeave={() => setHoveredIndex(null)}
                onClick={() => clickable && onSliceClick(slice)}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-xl border text-left transition ${
                  isHovered
                    ? 'bg-slate-50 border-slate-200 shadow-xs'
                    : 'bg-white border-transparent hover:bg-slate-50'
                } ${clickable ? 'cursor-pointer' : 'cursor-default'}`}
              >
                <div className="flex items-center space-x-2.5 min-w-0">
                  <div
                    className="w-3 h-3 rounded-full shrink-0"
                    style={{
                      background: slice.gradient
                        ? `linear-gradient(135deg, ${slice.gradient[0]}, ${slice.gradient[1]})`
                        : slice.color,
                    }}
                  />
                  <span className="text-xs font-semibold text-slate-700 truncate">
                    {slice.label}
                  </span>
                </div>
                <div className="flex items-center space-x-2.5 text-xs shrink-0">
                  <span className="font-bold text-slate-900 tabular-nums">
                    {slice.value || 0}
                  </span>
                  <span className="text-[11px] text-slate-500 font-semibold w-11 text-right tabular-nums">
                    {slice.pctText}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default PieChart;

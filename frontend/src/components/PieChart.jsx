import { useState } from 'react';

const PieChart = ({
  data = [],
  title = '',
  size = 180,
  donut = true,
  innerRadiusRatio = 0.62,
  showLegend = true,
  centerLabel = 'Total',
}) => {
  const [hoveredIndex, setHoveredIndex] = useState(null);

  const totalValue = data.reduce((sum, item) => sum + (item.value || 0), 0);

  // Helper to convert polar coordinates to Cartesian
  const polarToCartesian = (centerX, centerY, radius, angleInDegrees) => {
    const angleInRadians = ((angleInDegrees - 90) * Math.PI) / 180.0;
    return {
      x: centerX + radius * Math.cos(angleInRadians),
      y: centerY + radius * Math.sin(angleInRadians),
    };
  };

  // Generate SVG path for a pie slice or donut arc
  const describeArc = (x, y, radius, innerRadius, startAngle, endAngle) => {
    // If it's a full 360 circle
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

  // Calculate slice angles
  let cumulativeAngle = 0;
  const slices = data.map((item, idx) => {
    const value = item.value || 0;
    const percentage = totalValue > 0 ? (value / totalValue) * 100 : 0;
    const angle = totalValue > 0 ? (value / totalValue) * 360 : 0;
    const startAngle = cumulativeAngle;
    const endAngle = cumulativeAngle + angle;
    cumulativeAngle += angle;

    return {
      ...item,
      percentage: Math.round(percentage),
      startAngle,
      endAngle,
      path: value > 0 ? describeArc(center, center, radius, innerRadius, startAngle, endAngle) : '',
      index: idx,
    };
  });

  const activeSlice = hoveredIndex !== null ? slices[hoveredIndex] : null;

  return (
    <div className="flex flex-col sm:flex-row items-center justify-between gap-6">
      {/* SVG Chart */}
      <div className="relative shrink-0 flex items-center justify-center" style={{ width: size, height: size }}>
        {totalValue === 0 ? (
          <div className="flex flex-col items-center justify-center text-center p-4">
            <div className="w-24 h-24 rounded-full border-4 border-dashed border-slate-200 dark:border-slate-800 flex items-center justify-center">
              <span className="text-xs text-slate-400">No Data</span>
            </div>
          </div>
        ) : (
          <>
            <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="overflow-visible">
              <defs>
                {data.map((item, idx) => (
                  <linearGradient
                    key={`grad-${idx}`}
                    id={`pie-grad-${idx}`}
                    x1="0%"
                    y1="0%"
                    x2="100%"
                    y2="100%"
                  >
                    <stop offset="0%" stopColor={item.gradient ? item.gradient[0] : item.color} />
                    <stop offset="100%" stopColor={item.gradient ? item.gradient[1] : item.color} />
                  </linearGradient>
                ))}
                <filter id="pieShadow" x="-20%" y="-20%" width="140%" height="140%">
                  <feDropShadow dx="0" dy="4" stdDeviation="4" floodOpacity="0.15" />
                </filter>
              </defs>

              {/* Slices */}
              {slices.map((slice, idx) => {
                if (slice.value === 0) return null;
                const isHovered = hoveredIndex === idx;
                return (
                  <path
                    key={idx}
                    d={slice.path}
                    fill={`url(#pie-grad-${idx})`}
                    stroke="currentColor"
                    className="text-white dark:text-slate-900 transition-all duration-300 cursor-pointer"
                    strokeWidth={isHovered ? 3 : 2}
                    style={{
                      transformOrigin: `${center}px ${center}px`,
                      transform: isHovered ? 'scale(1.05)' : 'scale(1)',
                      filter: isHovered ? 'url(#pieShadow)' : 'none',
                    }}
                    onMouseEnter={() => setHoveredIndex(idx)}
                    onMouseLeave={() => setHoveredIndex(null)}
                  />
                );
              })}
            </svg>

            {/* Center Donut Hole Text */}
            {donut && (
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center">
                <span className="text-2xl font-extrabold text-slate-800 dark:text-white leading-tight">
                  {activeSlice ? activeSlice.value : totalValue}
                </span>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  {activeSlice ? activeSlice.label : centerLabel}
                </span>
                {activeSlice && (
                  <span className="text-[10px] font-bold text-[#E44332] dark:text-[#F87171] mt-0.5">
                    {activeSlice.percentage}%
                  </span>
                )}
              </div>
            )}
          </>
        )}
      </div>

      {/* Legend & Color Breakdown */}
      {showLegend && (
        <div className="flex-1 w-full space-y-2.5">
          {title && (
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
              {title}
            </h4>
          )}
          {data.map((item, idx) => {
            const isHovered = hoveredIndex === idx;
            const percentage = totalValue > 0 ? Math.round(((item.value || 0) / totalValue) * 100) : 0;
            return (
              <div
                key={idx}
                onMouseEnter={() => setHoveredIndex(idx)}
                onMouseLeave={() => setHoveredIndex(null)}
                className={`flex items-center justify-between p-2 rounded-xl transition cursor-pointer ${
                  isHovered
                    ? 'bg-slate-100 dark:bg-slate-800/80 shadow-xs scale-[1.02]'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                }`}
              >
                <div className="flex items-center space-x-2.5">
                  <div
                    className="w-3 h-3 rounded-full shrink-0 shadow-xs"
                    style={{
                      background: item.gradient
                        ? `linear-gradient(135deg, ${item.gradient[0]}, ${item.gradient[1]})`
                        : item.color,
                    }}
                  />
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {item.label}
                  </span>
                </div>
                <div className="flex items-center space-x-2 text-xs">
                  <span className="font-bold text-slate-800 dark:text-slate-100">
                    {item.value || 0}
                  </span>
                  <span className="text-[11px] text-slate-400 font-medium w-8 text-right">
                    {percentage}%
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default PieChart;

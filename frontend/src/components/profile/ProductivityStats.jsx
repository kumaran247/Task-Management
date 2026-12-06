const StatCard = ({ icon, label, value, description, accentColor, progress = null }) => (
  <div className="bg-white rounded-2xl border border-[#E7EAF1] p-5 shadow-sm hover:shadow-md transition flex flex-col justify-between space-y-3">
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <span className="text-xs font-semibold text-[#7D8AA3] uppercase tracking-wider block">
          {label}
        </span>
        <div className="text-2xl sm:text-3xl font-extrabold text-[#17233D] mt-1 tracking-tight">
          {value}
        </div>
      </div>
      <div
        className={`w-10 h-10 rounded-xl flex items-center justify-center text-lg shrink-0 ${accentColor}`}
      >
        {icon}
      </div>
    </div>

    <div className="space-y-2">
      {progress !== null && (
        <div className="w-full h-1.5 rounded-full bg-[#F3F5F9] overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#E84535] to-[#FF8A3D] transition-all duration-300"
            style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
          />
        </div>
      )}
      <p className="text-xs text-[#7D8AA3] leading-snug">{description}</p>
    </div>
  </div>
);

const ProductivityStats = ({
  completedCount,
  activeCount,
  totalCount,
  projectCount,
  productivityPercent,
  productivityFormatted,
  workspaceName,
}) => {
  const scopeLabel = workspaceName ? `in ${workspaceName}` : 'in active workspace';

  return (
    <section aria-label="Productivity Overview" className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-bold text-[#17233D]">Productivity Overview</h2>
        <span className="text-xs text-[#7D8AA3]">Live metrics {scopeLabel}</span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          icon="✓"
          label="Tasks Completed"
          value={completedCount}
          description={`Finished deliverables out of ${totalCount} total`}
          accentColor="bg-emerald-50 text-emerald-600 border border-emerald-200/70 font-bold"
          progress={totalCount > 0 ? (completedCount / totalCount) * 100 : 0}
        />

        <StatCard
          icon="⚡"
          label="Active Tasks"
          value={activeCount}
          description="Pending & in-progress items excluding archived"
          accentColor="bg-[#FFF0ED] text-[#E84535] border border-[#E84535]/20"
          progress={totalCount > 0 ? (activeCount / totalCount) * 100 : 0}
        />

        <StatCard
          icon="📁"
          label="Total Projects"
          value={projectCount}
          description={`Active project categories ${scopeLabel}`}
          accentColor="bg-amber-50 text-amber-600 border border-amber-200/70"
        />

        <StatCard
          icon="📈"
          label="Productivity Score"
          value={productivityFormatted}
          description="Calculated from workspace task completion ratio"
          accentColor="bg-[#F3F5F9] text-[#17233D] border border-[#E7EAF1]"
          progress={productivityPercent}
        />
      </div>
    </section>
  );
};

export default ProductivityStats;

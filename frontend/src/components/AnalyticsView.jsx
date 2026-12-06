import { useMemo, useState } from 'react';
import { useWorkspace } from '../context/WorkspaceContext';
import PieChart from './PieChart';
import {
  CreatedVsCompletedChart,
  DailyVelocityBarChart,
  TrendLineChart,
} from './AnalyticsCharts';
import {
  computeWorkspaceAnalytics,
  DATE_RANGE_PRESETS,
  formatDateKeyFromDate,
  formatPercent,
  addDays,
} from '../services/analyticsService';

const InfoTooltip = ({ text }) => (
  <span className="relative group inline-flex items-center ml-1.5 align-middle">
    <button
      type="button"
      tabIndex={0}
      aria-label={text}
      className="w-4 h-4 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 text-[10px] font-bold inline-flex items-center justify-center focus:outline-none focus:ring-2 focus:ring-[#E44332]/40"
    >
      i
    </button>
    <span className="pointer-events-none opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity duration-150 absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-56 p-2.5 rounded-xl bg-slate-900 text-white text-[11px] leading-snug font-normal normal-case tracking-normal shadow-xl z-30">
      {text}
    </span>
  </span>
);

const DeltaBadge = ({ delta }) => {
  if (!delta || !delta.available) {
    return (
      <span className="inline-flex items-center text-[11px] font-medium text-slate-400">
        No prior data
      </span>
    );
  }

  if (delta.direction === 'flat') {
    return (
      <span className="inline-flex items-center text-[11px] font-semibold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">
        0 vs prior
      </span>
    );
  }

  const arrow = delta.direction === 'up' ? '↑' : '↓';
  const styleClass = delta.isPositiveOutcome
    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/70'
    : 'bg-rose-50 text-rose-700 border border-rose-200/70';

  return (
    <span className={`inline-flex items-center space-x-1 text-[11px] font-bold px-2 py-0.5 rounded-full ${styleClass}`}>
      <span>{arrow}</span>
      <span>{delta.label}</span>
    </span>
  );
};

const AnalyticsView = ({
  tasks: propTasks,
  onFilterTasks,
  onNewTask,
}) => {
  const {
    workspaces,
    activeWorkspaceId,
    activeWorkspace,
    tasks: contextTasks,
    projects: workspaceProjects,
    hiddenProjectNames = [],
    tasksLoading,
    switchWorkspace,
  } = useWorkspace();

  const effectiveTasks = Array.isArray(propTasks) ? propTasks : contextTasks;

  const [datePreset, setDatePreset] = useState('30d');
  const [customStart, setCustomStart] = useState(() =>
    formatDateKeyFromDate(addDays(new Date(), -13))
  );
  const [customEnd, setCustomEnd] = useState(() => formatDateKeyFromDate(new Date()));
  const [trendGrouping, setTrendGrouping] = useState('auto');
  const [projectSort, setProjectSort] = useState('active');
  const [refreshClock, setRefreshClock] = useState(() => Date.now());

  const analytics = useMemo(() => {
    return computeWorkspaceAnalytics({
      tasks: effectiveTasks,
      activeWorkspace,
      workspaceProjects,
      hiddenProjectNames,
      datePreset,
      customStart,
      customEnd,
      trendGrouping,
      projectSort,
      now: new Date(refreshClock),
    });
  }, [
    effectiveTasks,
    activeWorkspace,
    workspaceProjects,
    hiddenProjectNames,
    datePreset,
    customStart,
    customEnd,
    trendGrouping,
    projectSort,
    refreshClock,
  ]);

  const handleRefresh = () => {
    setRefreshClock(Date.now());
  };

  const navigateWithFilter = (filterPatch) => {
    if (onFilterTasks) {
      onFilterTasks(filterPatch);
    }
  };

  const isPersonal = analytics.workspaceType === 'personal';

  const kpiCards = [
    {
      id: 'total',
      label: 'Total Tasks',
      value: analytics.kpis.total.value,
      delta: analytics.kpis.total.delta,
      tooltip: `Total non-deleted, non-archived tasks created or completed inside "${analytics.range.label}".`,
      accentClass: 'text-slate-900',
      subtitle: `${analytics.range.label}`,
      filterPatch: { status: 'All', priority: 'All', project: 'All' },
    },
    {
      id: 'completed',
      label: 'Completed Tasks',
      value: analytics.kpis.completed.value,
      delta: analytics.kpis.completed.delta,
      tooltip: 'Tasks in the selected period cohort currently marked Completed.',
      accentClass: 'text-emerald-600',
      subtitle: 'Marked Completed',
      filterPatch: { status: 'Completed', priority: 'All', project: 'All' },
    },
    {
      id: 'inProgress',
      label: 'In Progress Tasks',
      value: analytics.kpis.inProgress.value,
      delta: analytics.kpis.inProgress.delta,
      tooltip: 'Tasks in the selected period cohort actively underway (status: In Progress).',
      accentClass: 'text-[#E44332]',
      subtitle: 'Actively underway',
      filterPatch: { status: 'In Progress', priority: 'All', project: 'All' },
    },
    {
      id: 'pending',
      label: 'Pending Tasks',
      value: analytics.kpis.pending.value,
      delta: analytics.kpis.pending.delta,
      tooltip: 'Tasks in the selected period cohort waiting to be started (status: Pending).',
      accentClass: 'text-amber-600',
      subtitle: 'Queued backlog',
      filterPatch: { status: 'Pending', priority: 'All', project: 'All' },
    },
    {
      id: 'overdue',
      label: 'Overdue Tasks',
      value: analytics.kpis.overdue.value,
      delta: analytics.kpis.overdue.delta,
      tooltip: 'Incomplete tasks in the selected period whose local due date is earlier than today.',
      accentClass: analytics.kpis.overdue.value > 0 ? 'text-rose-600' : 'text-slate-800',
      subtitle: analytics.kpis.overdue.value > 0 ? 'Past due date' : 'On schedule',
      filterPatch: null,
    },
    {
      id: 'completionRate',
      label: 'Completion Rate',
      value: analytics.kpis.completionRate.formatted,
      delta: analytics.kpis.completionRate.delta,
      tooltip: 'Percentage of cohort tasks completed: (Completed Tasks / Total Tasks) × 100.',
      accentClass: 'text-emerald-600',
      subtitle: `${analytics.current.completed} of ${analytics.current.total} tasks`,
      filterPatch: null,
    },
    {
      id: 'avgTime',
      label: 'Avg Completion Time',
      value: analytics.kpis.avgCompletionTime.formatted,
      delta: analytics.kpis.avgCompletionTime.delta,
      tooltip: 'Mean elapsed time from task creation to completion timestamp for tasks completed in this range.',
      accentClass: 'text-slate-900',
      subtitle:
        analytics.kpis.avgCompletionTime.sampleCount > 0
          ? `Across ${analytics.kpis.avgCompletionTime.sampleCount} completion${analytics.kpis.avgCompletionTime.sampleCount > 1 ? 's' : ''}`
          : 'No completed tasks yet',
      filterPatch: null,
    },
    {
      id: 'activeDays',
      label: 'Active Days',
      value: `${analytics.kpis.activeDays.value}/${analytics.kpis.activeDays.periodDays}`,
      delta: analytics.kpis.activeDays.delta,
      tooltip: 'Distinct calendar days in the selected range with recorded task creation, update, or completion activity.',
      accentClass: 'text-slate-900',
      subtitle: `${formatPercent(analytics.cadence.consistencyPct)} period consistency`,
      filterPatch: null,
    },
  ];

  const remainingCount = Math.max(0, analytics.current.total - analytics.current.completed);
  const lastUpdatedLabel = new Date(refreshClock).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });

  const maxPeriodTasks = Math.max(1, analytics.current.total);

  return (
    <div className="space-y-6">
      {/* Section 2: Professional Analytics Header */}
      <div className="bg-white rounded-2xl p-5 sm:p-6 border border-stone-200 shadow-xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center space-x-1.5 text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${
                  isPersonal
                    ? 'bg-stone-100 text-slate-700 border-stone-200'
                    : 'bg-[#FFF0ED] text-[#E44332] border-[#E44332]/30'
                }`}
              >
                <span>{isPersonal ? 'Personal Workspace (Private)' : `Shared Workspace: ${analytics.workspaceName}`}</span>
              </span>
              <span className="text-[11px] font-medium text-slate-400">
                Updated {lastUpdatedLabel} • {analytics.cohortTaskCount} task{analytics.cohortTaskCount === 1 ? '' : 's'} in range
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              Productivity Analytics
            </h1>
            <p className="text-xs sm:text-sm text-slate-500">
              {isPersonal
                ? 'Private execution velocity, completion efficiency, and deadline health for your personal workspace.'
                : `Team throughput, milestone progress, and workload cadence isolated to ${analytics.workspaceName}.`}
            </p>
          </div>

          {/* Controls: Workspace Switcher, Date Range, Refresh */}
          <div className="flex flex-wrap items-center gap-2.5">
            {workspaces.length > 0 && (
              <div className="flex flex-col">
                <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                  Workspace
                </label>
                <select
                  aria-label="Select analytics workspace"
                  value={activeWorkspaceId || ''}
                  onChange={(e) => switchWorkspace(e.target.value)}
                  className="px-3 py-2 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#E44332]/30"
                >
                  {workspaces.map((ws) => (
                    <option key={ws.id} value={ws.id}>
                      {ws.type === 'personal' ? `Personal: ${ws.name}` : `Shared: ${ws.name}`}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="flex flex-col">
              <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                Date Range
              </label>
              <select
                aria-label="Select analytics date range"
                value={datePreset}
                onChange={(e) => setDatePreset(e.target.value)}
                className="px-3 py-2 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#E44332]/30"
              >
                {DATE_RANGE_PRESETS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col justify-end self-end">
              <button
                type="button"
                onClick={handleRefresh}
                title="Recalculate analytics from latest workspace state"
                className="px-3.5 py-2 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 rounded-xl text-xs font-semibold transition inline-flex items-center space-x-1.5"
              >
                <span aria-hidden="true">↻</span>
                <span>Refresh</span>
              </button>
            </div>
          </div>
        </div>

        {/* Custom Date Range Pickers */}
        {datePreset === 'custom' && (
          <div className="pt-3 border-t border-stone-100 flex flex-wrap items-center gap-3">
            <div className="flex items-center space-x-2">
              <label className="text-xs font-semibold text-slate-500">From</label>
              <input
                type="date"
                value={customStart}
                max={customEnd || undefined}
                onChange={(e) => setCustomStart(e.target.value)}
                className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800"
              />
            </div>
            <div className="flex items-center space-x-2">
              <label className="text-xs font-semibold text-slate-500">To</label>
              <input
                type="date"
                value={customEnd}
                min={customStart || undefined}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800"
              />
            </div>
            <span className="text-[11px] text-slate-400">
              Comparing against the previous {analytics.range.dayCount}-day period ({analytics.range.prevStartKey} to {analytics.range.prevEndKey})
            </span>
          </div>
        )}

        {/* Range info notice if older tasks exist outside current filter */}
        {analytics.workload.outOfRangeTaskCount > 0 && datePreset !== 'all' && (
          <div className="pt-3 border-t border-stone-100 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-slate-500">
              Showing metrics for <strong>{analytics.range.label}</strong> ({analytics.range.startKey} to {analytics.range.endKey}).{' '}
              {analytics.workload.outOfRangeTaskCount} workspace task{analytics.workload.outOfRangeTaskCount > 1 ? 's' : ''} fall outside this date window.
            </span>
            <button
              type="button"
              onClick={() => setDatePreset('all')}
              className="text-xs font-bold text-[#E44332] hover:underline"
            >
              View All Time →
            </button>
          </div>
        )}
      </div>

      {/* Loading State */}
      {tasksLoading && analytics.eligibleTaskCount === 0 ? (
        <div className="bg-white rounded-2xl p-12 text-center border border-stone-200 space-y-2">
          <div className="w-6 h-6 border-2 border-[#E44332] border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs font-semibold text-slate-500">
            Syncing {analytics.workspaceName} analytics...
          </p>
        </div>
      ) : analytics.eligibleTaskCount === 0 ? (
        /* Graceful Empty Workspace State */
        <div className="bg-white rounded-2xl p-12 text-center border border-stone-200 space-y-3">
          <h3 className="text-lg font-bold text-slate-800">
            No tasks in {analytics.workspaceName} yet
          </h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
            Create tasks and update their statuses or due dates to unlock real completion trends, weekly velocity, project metrics, and workload insights.
          </p>
          {onNewTask && (
            <button
              type="button"
              onClick={onNewTask}
              className="mt-2 px-4 py-2 bg-[#E44332] hover:bg-[#D33E31] text-white text-xs font-bold rounded-xl shadow-sm transition"
            >
              + Create First Task
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Section 3: 8 Summary KPI Cards (2 clean 4-card rows on desktop) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {kpiCards.map((card) => (
              <div
                key={card.id}
                onClick={() => card.filterPatch && navigateWithFilter(card.filterPatch)}
                className={`bg-white rounded-2xl p-5 border border-stone-200 shadow-xs transition ${
                  card.filterPatch ? 'cursor-pointer hover:border-[#E44332]/40' : ''
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center">
                    <span>{card.label}</span>
                    <InfoTooltip text={card.tooltip} />
                  </span>
                </div>
                <div className={`text-3xl font-extrabold mt-2 tabular-nums ${card.accentClass}`}>
                  {card.value}
                </div>
                <div className="mt-3 flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium text-slate-500 truncate">
                    {card.subtitle}
                  </span>
                  <DeltaBadge delta={card.delta} />
                </div>
              </div>
            ))}
          </div>

          {/* Section 4 & 5: Status Distribution & Priority Matrix */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Status Donut Chart */}
            <div className="bg-white rounded-2xl p-6 border border-stone-200 shadow-xs flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between mb-5 gap-3">
                  <div>
                    <h3 className="text-base font-bold text-slate-900">
                      Task Status Distribution
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Mutually exclusive breakdown across Completed, In Progress, and Pending. Click a segment to filter tasks.
                    </p>
                  </div>
                  <span className="text-[11px] font-bold text-slate-600 bg-slate-100 px-2.5 py-1 rounded-full shrink-0">
                    {analytics.current.total} Total
                  </span>
                </div>

                <PieChart
                  data={analytics.statusDistribution}
                  title="Workflow Stages"
                  size={190}
                  donut={true}
                  innerRadiusRatio={0.64}
                  centerLabel="Total Tasks"
                  onSliceClick={(slice) =>
                    navigateWithFilter({ status: slice.key, priority: 'All', project: 'All' })
                  }
                />
              </div>

              <div className="mt-4 pt-3 border-t border-stone-100 flex items-center justify-between text-[11px] text-slate-500">
                <span>Overdue items are tracked separately so task totals never double-count.</span>
                {analytics.current.overdue > 0 && (
                  <span className="font-bold text-rose-600 shrink-0 ml-2">
                    {analytics.current.overdue} overdue
                  </span>
                )}
              </div>
            </div>

            {/* Priority Pie Chart */}
            <div className="bg-white rounded-2xl p-6 border border-stone-200 shadow-xs flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between mb-5 gap-3">
                  <div>
                    <h3 className="text-base font-bold text-slate-900">
                      Priority Distribution
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Urgency mix by High, Medium, and Low priority. Click a priority to inspect matching tasks.
                    </p>
                  </div>
                  <span className="text-[11px] font-bold text-amber-700 bg-amber-50 border border-amber-200/60 px-2.5 py-1 rounded-full shrink-0">
                    Priority Mix
                  </span>
                </div>

                <PieChart
                  data={analytics.priorityDistribution}
                  title="Urgency Levels"
                  size={190}
                  donut={false}
                  onSliceClick={(slice) =>
                    navigateWithFilter({ priority: slice.key, status: 'All', project: 'All' })
                  }
                />
              </div>

              {analytics.priorityInsight && (
                <div className="mt-4 pt-3 border-t border-stone-100 text-xs text-slate-600 bg-stone-50/80 px-3 py-2 rounded-xl border border-stone-200/70">
                  <strong className="text-slate-800">Priority Insight:</strong> {analytics.priorityInsight}
                </div>
              )}
            </div>
          </div>

          {/* Section 6 & 7: Overall Completion Analytics & Weekly Velocity / Cadence */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Overall Completion Rate Redesign */}
            <div className="bg-white rounded-2xl p-6 border border-stone-200 shadow-xs flex flex-col justify-between space-y-5">
              <div>
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h3 className="text-base font-bold text-slate-900">
                      Overall Completion Analytics
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Completion Rate = (Completed Tasks / Total Tasks) × 100
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-2xl font-extrabold text-emerald-600 tabular-nums">
                      {analytics.kpis.completionRate.formatted}
                    </div>
                    <DeltaBadge delta={analytics.kpis.completionRate.delta} />
                  </div>
                </div>

                {/* Segmented Status Progress Bar */}
                <div className="mt-5">
                  <div className="w-full h-3.5 bg-stone-100 rounded-full overflow-hidden flex">
                    {analytics.current.total > 0 && (
                      <>
                        <div
                          className="h-full bg-emerald-500 transition-all duration-500"
                          style={{
                            width: `${(analytics.current.completed / maxPeriodTasks) * 100}%`,
                          }}
                          title={`Completed: ${analytics.current.completed}`}
                        />
                        <div
                          className="h-full bg-[#E44332] transition-all duration-500"
                          style={{
                            width: `${(analytics.current.inProgress / maxPeriodTasks) * 100}%`,
                          }}
                          title={`In Progress: ${analytics.current.inProgress}`}
                        />
                        <div
                          className="h-full bg-amber-400 transition-all duration-500"
                          style={{
                            width: `${(analytics.current.pending / maxPeriodTasks) * 100}%`,
                          }}
                          title={`Pending: ${analytics.current.pending}`}
                        />
                      </>
                    )}
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-500 mt-2">
                    <span>{analytics.current.completed} completed</span>
                    <span>{remainingCount} remaining ({analytics.current.inProgress} in progress, {analytics.current.pending} pending)</span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3 pt-4 border-t border-stone-100 text-center">
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <span className="text-[11px] font-medium text-slate-500 block">Completed Ratio</span>
                  <span className="text-lg font-extrabold text-slate-900 mt-0.5 block tabular-nums">
                    {analytics.current.completed}/{analytics.current.total}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <span className="text-[11px] font-medium text-slate-500 block">Prior Period Rate</span>
                  <span className="text-lg font-extrabold text-slate-700 mt-0.5 block tabular-nums">
                    {analytics.previous && analytics.previous.total > 0
                      ? formatPercent(analytics.previous.completionRate)
                      : '—'}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <span className="text-[11px] font-medium text-slate-500 block">Rate Change</span>
                  <span
                    className={`text-lg font-extrabold mt-0.5 block tabular-nums ${
                      !analytics.kpis.completionRate.delta.available
                        ? 'text-slate-400'
                        : analytics.kpis.completionRate.delta.isPositiveOutcome
                          ? 'text-emerald-600'
                          : 'text-rose-600'
                    }`}
                  >
                    {analytics.kpis.completionRate.delta.available
                      ? analytics.kpis.completionRate.delta.label
                      : '—'}
                  </span>
                </div>
              </div>

              <div className="text-[11px] text-slate-400">
                Deleted and archived tasks are excluded from all completion calculations.
              </div>
            </div>

            {/* Weekly Velocity & Work Cadence */}
            <div className="bg-white rounded-2xl p-6 border border-stone-200 shadow-xs flex flex-col justify-between space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    Weekly Velocity & Cadence
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Tasks completed per day ({analytics.weeklyVelocity.startLabel} – {analytics.weeklyVelocity.endLabel})
                  </p>
                </div>
                <div className="flex items-center space-x-2">
                  <span className="text-xs font-bold text-slate-800 bg-slate-100 px-2.5 py-1 rounded-full tabular-nums">
                    {analytics.weeklyVelocity.total} completed / 7d
                  </span>
                  <DeltaBadge delta={analytics.weeklyVelocity.delta} />
                </div>
              </div>

              <DailyVelocityBarChart data={analytics.dailyVelocity} />

              {/* Work Cadence Summary */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-3 border-t border-stone-100 text-center">
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                    Avg / Active Day
                  </span>
                  <span className="text-sm font-extrabold text-slate-900 mt-0.5 block tabular-nums">
                    {analytics.weeklyVelocity.avgPerActiveDay}
                  </span>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                    Active Days
                  </span>
                  <span className="text-sm font-extrabold text-slate-900 mt-0.5 block tabular-nums">
                    {analytics.cadence.activeDays}/{analytics.cadence.periodDays}
                  </span>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                    Completion Days
                  </span>
                  <span className="text-sm font-extrabold text-emerald-600 mt-0.5 block tabular-nums">
                    {analytics.cadence.completionDays}
                  </span>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                    Longest Streak
                  </span>
                  <span className="text-sm font-extrabold text-[#E44332] mt-0.5 block tabular-nums">
                    {analytics.cadence.longestStreak}d
                  </span>
                </div>
              </div>

              {analytics.fallbackCompletionCount > 0 && (
                <p className="text-[11px] text-slate-400">
                  Note: {analytics.fallbackCompletionCount} legacy completed task{analytics.fallbackCompletionCount > 1 ? 's' : ''} lacked a dedicated completion timestamp and used last-updated time.
                </p>
              )}
            </div>
          </div>

          {/* Section 8: Productivity Trends */}
          <div className="bg-white rounded-2xl p-6 border border-stone-200 shadow-xs space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Productivity Trends
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Task completion throughput, workload inflow vs outflow, and cumulative completion rate across {analytics.range.label}.
                </p>
              </div>

              <div className="inline-flex items-center bg-slate-100 p-1 rounded-xl self-start">
                {[
                  { id: 'auto', label: `Auto (${analytics.range.recommendedGroupBy})` },
                  { id: 'daily', label: 'Daily' },
                  { id: 'weekly', label: 'Weekly' },
                  { id: 'monthly', label: 'Monthly' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setTrendGrouping(opt.id)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold capitalize transition ${
                      trendGrouping === opt.id
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* A. Task Completion Trend */}
              <div className="p-4 rounded-xl bg-slate-50/60 border border-stone-200/70 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                      Task Completion Trend
                    </h4>
                    <p className="text-[11px] text-slate-500">Tasks completed over time</p>
                  </div>
                  <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                    {analytics.current.completedInPeriodCount} done
                  </span>
                </div>
                <TrendLineChart
                  data={analytics.trendSeries}
                  valueKey="completed"
                  color="#10B981"
                />
              </div>

              {/* B. Creation vs Completion */}
              <div className="p-4 rounded-xl bg-slate-50/60 border border-stone-200/70 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                      Created vs Completed
                    </h4>
                    <p className="text-[11px] text-slate-500">Workload growth vs burn-down</p>
                  </div>
                  <div className="flex items-center space-x-2 text-[10px] font-semibold">
                    <span className="inline-flex items-center space-x-1 text-slate-600">
                      <span className="w-2 h-2 rounded-xs bg-slate-400 inline-block" />
                      <span>Created</span>
                    </span>
                    <span className="inline-flex items-center space-x-1 text-emerald-700">
                      <span className="w-2 h-2 rounded-xs bg-emerald-500 inline-block" />
                      <span>Done</span>
                    </span>
                  </div>
                </div>
                <CreatedVsCompletedChart data={analytics.trendSeries} />
              </div>

              {/* C. Completion Rate Trend */}
              <div className="p-4 rounded-xl bg-slate-50/60 border border-stone-200/70 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                      Completion Rate Trend
                    </h4>
                    <p className="text-[11px] text-slate-500">Cumulative % completed over time</p>
                  </div>
                  <span className="text-xs font-bold text-[#E44332] bg-[#FFF0ED] px-2 py-0.5 rounded-full">
                    {analytics.kpis.completionRate.formatted}
                  </span>
                </div>
                <TrendLineChart
                  data={analytics.trendSeries}
                  valueKey="completionRate"
                  color="#E44332"
                  unit="%"
                  maxDomain={100}
                />
              </div>
            </div>
          </div>

          {/* Section 9: Project Breakdown (Active Workspace Only) */}
          <div className="bg-white rounded-2xl p-6 border border-stone-200 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Projects Breakdown — {analytics.workspaceName}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Per-project task completion within the active {isPersonal ? 'personal' : 'shared'} workspace ({analytics.range.label}). Click a project to view its tasks.
                </p>
              </div>

              <div className="flex items-center space-x-2">
                <label className="text-[11px] font-semibold text-slate-500">Sort by</label>
                <select
                  aria-label="Sort projects"
                  value={projectSort}
                  onChange={(e) => setProjectSort(e.target.value)}
                  className="px-2.5 py-1.5 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl text-slate-800"
                >
                  <option value="active">Most Active</option>
                  <option value="workload">Highest Workload</option>
                  <option value="completion">Completion %</option>
                  <option value="name">Name (A–Z)</option>
                </select>
              </div>
            </div>

            {analytics.projectBreakdown.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400 bg-slate-50 rounded-xl border border-dashed border-slate-200">
                No active projects in this workspace.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {analytics.projectBreakdown.map((proj) => (
                  <button
                    key={proj.name}
                    type="button"
                    onClick={() =>
                      navigateWithFilter({ project: proj.name, status: 'All', priority: 'All' })
                    }
                    className="text-left p-4 rounded-xl bg-[#FFFDF9] hover:bg-white border border-stone-200 hover:border-[#E44332]/40 hover:shadow-sm transition flex flex-col justify-between space-y-3"
                  >
                    <div className="flex items-center justify-between w-full">
                      <div className="flex items-center space-x-2 min-w-0">
                        <span className="text-base shrink-0">{proj.icon}</span>
                        <span className="text-sm font-bold text-slate-900 truncate">
                          {proj.name}
                        </span>
                      </div>
                      <span className="text-xs font-extrabold text-emerald-700 bg-emerald-50 border border-emerald-200/70 px-2 py-0.5 rounded-full shrink-0 ml-2 tabular-nums">
                        {formatPercent(proj.completionRate)}
                      </span>
                    </div>

                    <div className="w-full space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] text-slate-500">
                        <span>{proj.total} task{proj.total === 1 ? '' : 's'}</span>
                        <span>{proj.completed} completed</span>
                      </div>
                      <div className="w-full bg-stone-200/80 h-1.5 rounded-full overflow-hidden">
                        <div
                          className="bg-emerald-500 h-full rounded-full transition-all duration-500"
                          style={{ width: `${proj.completionRate}%` }}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-1.5 pt-2 border-t border-stone-200/60 w-full text-center text-[10px]">
                      <div className="bg-emerald-50/80 text-emerald-700 font-semibold py-1 rounded-md tabular-nums">
                        {proj.completed} Done
                      </div>
                      <div className="bg-[#FFF0ED] text-[#E44332] font-semibold py-1 rounded-md tabular-nums">
                        {proj.inProgress} Active
                      </div>
                      <div className="bg-amber-50 text-amber-700 font-semibold py-1 rounded-md tabular-nums">
                        {proj.pending} Pending
                      </div>
                    </div>

                    {proj.total > 0 && (
                      <div className="flex items-center justify-between w-full text-[10px] text-slate-500">
                        <span>
                          Priority: {proj.priorities.High}H · {proj.priorities.Medium}M · {proj.priorities.Low}L
                        </span>
                        <span className="font-semibold text-[#E44332]">View →</span>
                      </div>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Section 10 & 11: Workload & Overdue Insights + Automated Productivity Insights */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Workload & Overdue Insights */}
            <div className="bg-white rounded-2xl p-6 border border-stone-200 shadow-xs space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    Workload & Overdue Analysis
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Live open-task pressure and upcoming deadlines in {analytics.workspaceName}.
                  </p>
                </div>
                <span className="text-[11px] font-bold text-slate-600 bg-slate-100 px-2.5 py-1 rounded-full shrink-0">
                  {analytics.workload.incompleteCount} Open
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 rounded-xl bg-rose-50/70 border border-rose-200/70">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-rose-700 block">
                    Overdue
                  </span>
                  <span className="text-xl font-extrabold text-rose-600 mt-0.5 block tabular-nums">
                    {analytics.workload.overdueCount}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200/70">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700 block">
                    Due Today
                  </span>
                  <span className="text-xl font-extrabold text-amber-600 mt-0.5 block tabular-nums">
                    {analytics.workload.dueTodayCount}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                    Upcoming 7d
                  </span>
                  <span className="text-xl font-extrabold text-slate-800 mt-0.5 block tabular-nums">
                    {analytics.workload.upcoming7dCount}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-[#FFF0ED] border border-[#E44332]/25">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#E44332] block">
                    High Priority
                  </span>
                  <span className="text-xl font-extrabold text-[#E44332] mt-0.5 block tabular-nums">
                    {analytics.workload.highPriorityIncompleteCount}
                  </span>
                </div>
              </div>

              {/* Actionable Data-Driven Summaries */}
              <div className="space-y-2 pt-2 border-t border-stone-100 text-xs">
                {analytics.workload.highPriorityIncompleteCount > 0 && (
                  <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-200/60">
                    <span className="text-slate-700">
                      You have <strong>{analytics.workload.highPriorityIncompleteCount}</strong> high-priority incomplete task{analytics.workload.highPriorityIncompleteCount > 1 ? 's' : ''}.
                    </span>
                    <button
                      type="button"
                      onClick={() => navigateWithFilter({ priority: 'High', status: 'All', project: 'All' })}
                      className="font-bold text-[#E44332] hover:underline shrink-0 ml-2"
                    >
                      Filter High →
                    </button>
                  </div>
                )}

                {analytics.workload.dueNext24hCount > 0 && (
                  <div className="flex items-center justify-between p-2.5 rounded-xl bg-amber-50/60 border border-amber-200/60 text-amber-900">
                    <span>
                      <strong>{analytics.workload.dueNext24hCount}</strong> open task{analytics.workload.dueNext24hCount > 1 ? 's are' : ' is'} due today or within the next 24 hours.
                    </span>
                  </div>
                )}

                {analytics.workload.overdueCount > 0 ? (
                  <div className="flex items-center justify-between p-2.5 rounded-xl bg-rose-50/70 border border-rose-200/70 text-rose-800">
                    <span>
                      <strong>{analytics.workload.overdueCount}</strong> overdue task{analytics.workload.overdueCount > 1 ? 's' : ''} passed their deadline.
                    </span>
                    <button
                      type="button"
                      onClick={() => navigateWithFilter({ status: 'Pending', priority: 'All', project: 'All' })}
                      className="font-bold text-rose-700 hover:underline shrink-0 ml-2"
                    >
                      Review →
                    </button>
                  </div>
                ) : (
                  <div className="p-2.5 rounded-xl bg-emerald-50/70 border border-emerald-200/70 text-emerald-800">
                    No overdue tasks in {analytics.workspaceName}. Current schedule is clear.
                  </div>
                )}
              </div>
            </div>

            {/* Automated Productivity Insights */}
            <div className="bg-white rounded-2xl p-6 border border-stone-200 shadow-xs space-y-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Productivity Insights
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Automatically computed signals from verified task timestamps in this workspace.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {analytics.insights.map((insight) => {
                  const toneBorder =
                    insight.tone === 'emerald'
                      ? 'border-emerald-200/80 bg-emerald-50/40'
                      : insight.tone === 'rose'
                        ? 'border-rose-200/80 bg-rose-50/40'
                        : insight.tone === 'coral'
                          ? 'border-[#E44332]/25 bg-[#FFF0ED]/50'
                          : insight.tone === 'amber'
                            ? 'border-amber-200/80 bg-amber-50/40'
                            : 'border-stone-200/80 bg-slate-50/60';

                  return (
                    <div
                      key={insight.id}
                      className={`p-3.5 rounded-xl border ${toneBorder}`}
                    >
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                        {insight.label}
                      </span>
                      <div className="text-base font-extrabold text-slate-900 mt-1">
                        {insight.value}
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                        {insight.detail}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default AnalyticsView;

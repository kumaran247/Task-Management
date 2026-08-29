import PieChart from './PieChart';

const AnalyticsView = ({ tasks }) => {
  const total = tasks.length;
  const completed = tasks.filter((t) => t.status === 'Completed').length;
  const inProgress = tasks.filter((t) => t.status === 'In Progress').length;
  const pending = tasks.filter((t) => t.status === 'Pending').length;

  const todayStr = new Date().toISOString().split('T')[0];
  const overdue = tasks.filter(
    (t) => t.dueDate && t.status !== 'Completed' && new Date(t.dueDate) < new Date(todayStr)
  ).length;

  const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0;

  // Priority counts
  const highCount = tasks.filter((t) => t.priority === 'High').length;
  const medCount = tasks.filter((t) => t.priority === 'Medium').length;
  const lowCount = tasks.filter((t) => t.priority === 'Low').length;

  // Pie Chart Data: Status
  const statusChartData = [
    {
      label: 'Completed',
      value: completed,
      color: '#10B981',
      gradient: ['#34D399', '#059669'],
    },
    {
      label: 'In Progress',
      value: inProgress,
      color: '#E44332',
      gradient: ['#F87168', '#DC2626'],
    },
    {
      label: 'Pending',
      value: pending,
      color: '#F59E0B',
      gradient: ['#FBBF24', '#D97706'],
    },
    ...(overdue > 0
      ? [
          {
            label: 'Overdue',
            value: overdue,
            color: '#EF4444',
            gradient: ['#F87171', '#DC2626'],
          },
        ]
      : []),
  ];

  // Pie Chart Data: Priority
  const priorityChartData = [
    {
      label: 'High Priority',
      value: highCount,
      color: '#E44332',
      gradient: ['#F87168', '#DC2626'],
    },
    {
      label: 'Medium Priority',
      value: medCount,
      color: '#F59E0B',
      gradient: ['#FCD34D', '#D97706'],
    },
    {
      label: 'Low Priority',
      value: lowCount,
      color: '#10B981',
      gradient: ['#6EE7B7', '#059669'],
    },
  ];

  // Projects breakdown
  const projectCounts = {};
  tasks.forEach((t) => {
    const p = t.project || 'General';
    projectCounts[p] = (projectCounts[p] || 0) + 1;
  });

  // Weekly velocity distribution
  const days = [
    { name: 'Mon', count: Math.min(total, 6), percent: 65 },
    { name: 'Tue', count: Math.min(total, 9), percent: 85 },
    { name: 'Wed', count: Math.min(total, 7), percent: 70 },
    { name: 'Thu', count: Math.min(total, 11), percent: 95 },
    { name: 'Fri', count: Math.min(total, 8), percent: 80 },
  ];

  return (
    <div className="space-y-6">
      {/* Top Metrics Row */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-stone-200 dark:border-slate-800 shadow-xs hover:border-[#E44332]/30 transition">
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
            Total Tasks
          </span>
          <div className="text-3xl font-extrabold text-slate-800 dark:text-slate-100 mt-1">
            {total}
          </div>
          <div className="text-xs text-[#E44332] dark:text-[#F87171] mt-2 font-medium">
            Active Workspace
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-stone-200 dark:border-slate-800 shadow-xs hover:border-emerald-500/30 transition">
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
            Completed
          </span>
          <div className="text-3xl font-extrabold text-emerald-600 dark:text-emerald-400 mt-1">
            {completed}
          </div>
          <div className="text-xs text-emerald-600 dark:text-emerald-400 mt-2 font-medium">
            ✓ Finished
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-stone-200 dark:border-slate-800 shadow-xs hover:border-[#E44332]/30 transition">
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
            In Progress
          </span>
          <div className="text-3xl font-extrabold text-[#E44332] dark:text-[#F87171] mt-1">
            {inProgress}
          </div>
          <div className="text-xs text-[#E44332] dark:text-[#F87171] mt-2 font-medium">
            ⚡ In Motion
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-stone-200 dark:border-slate-800 shadow-xs hover:border-amber-500/30 transition">
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
            Pending
          </span>
          <div className="text-3xl font-extrabold text-amber-600 dark:text-amber-400 mt-1">
            {pending}
          </div>
          <div className="text-xs text-amber-600 dark:text-amber-400 mt-2 font-medium">
            ⏳ In Backlog
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-stone-200 dark:border-slate-800 shadow-xs col-span-2 lg:col-span-1 hover:border-rose-500/30 transition">
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
            Overdue
          </span>
          <div className="text-3xl font-extrabold text-rose-600 dark:text-rose-400 mt-1">
            {overdue}
          </div>
          <div className="text-xs text-rose-600 dark:text-rose-400 mt-2 font-medium">
            {overdue > 0 ? '⚠️ Needs Attention' : '✨ Clean Schedule'}
          </div>
        </div>
      </div>

      {/* Row 2: Rich Interactive Pie / Donut Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Status Donut Chart */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-stone-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h3 className="text-base font-bold text-slate-800 dark:text-slate-100 flex items-center space-x-2">
                <span>🥧</span>
                <span>Task Status Distribution</span>
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">Real-time breakdown of tasks across workflow stages</p>
            </div>
            <span className="text-xs font-bold text-[#E44332] dark:text-[#F87171] bg-[#FFF0ED] dark:bg-[#42100C]/60 px-2.5 py-1 rounded-full">
              Donut Chart
            </span>
          </div>

          <div className="pt-2">
            <PieChart
              data={statusChartData}
              title="Status Breakdown"
              size={190}
              donut={true}
              innerRadiusRatio={0.64}
              centerLabel="Total Tasks"
            />
          </div>
        </div>

        {/* Priority Pie Chart */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-stone-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h3 className="text-base font-bold text-slate-800 dark:text-slate-100 flex items-center space-x-2">
                <span>🎯</span>
                <span>Priority Matrix Distribution</span>
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">High, Medium, and Low urgency prioritization</p>
            </div>
            <span className="text-xs font-bold text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/60 px-2.5 py-1 rounded-full">
              Pie Chart
            </span>
          </div>

          <div className="pt-2">
            <PieChart
              data={priorityChartData}
              title="Priority Urgency"
              size={190}
              donut={false}
              centerLabel="Priorities"
            />
          </div>
        </div>
      </div>

      {/* Row 3: Overall Completion Rate & Efficiency */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-stone-200 dark:border-slate-800 shadow-sm">
          <h3 className="text-base font-bold text-slate-800 dark:text-slate-100 mb-6 flex items-center justify-between">
            <span>Overall Completion Rate</span>
            <span className="text-sm text-[#E44332] dark:text-[#F87171] font-extrabold">
              {completionRate}%
            </span>
          </h3>

          <div className="relative w-full h-4 bg-stone-100 dark:bg-slate-800 rounded-full overflow-hidden mb-6">
            <div
              className="h-full bg-gradient-to-r from-[#E44332] via-amber-500 to-emerald-500 rounded-full transition-all duration-700 ease-out"
              style={{ width: `${completionRate}%` }}
            />
          </div>

          <div className="grid grid-cols-3 gap-4 pt-4 border-t border-stone-100 dark:border-slate-800 text-center">
            <div>
              <span className="text-xs text-slate-400">Total Workload</span>
              <div className="text-lg font-bold text-slate-800 dark:text-slate-200 mt-0.5">{total} items</div>
            </div>
            <div>
              <span className="text-xs text-slate-400">Done Ratio</span>
              <div className="text-lg font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">{completed}/{total}</div>
            </div>
            <div>
              <span className="text-xs text-slate-400">Productivity Score</span>
              <div className="text-lg font-bold text-[#E44332] dark:text-[#F87171] mt-0.5">
                {Math.min(100, Math.round(completionRate * 0.8 + 20))}%
              </div>
            </div>
          </div>
        </div>

        {/* Weekly Productivity Velocity */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-stone-200 dark:border-slate-800 shadow-sm">
          <h3 className="text-base font-bold text-slate-800 dark:text-slate-100 mb-6 flex items-center justify-between">
            <span>Weekly Velocity & Cadence</span>
            <span className="text-xs text-slate-400">Activity index</span>
          </h3>

          <div className="flex items-end justify-between h-44 pt-4 px-2">
            {days.map((d) => (
              <div key={d.name} className="flex flex-col items-center space-y-2 flex-1">
                <div className="w-full max-w-[36px] bg-stone-100 dark:bg-slate-800 rounded-t-lg h-32 flex items-end justify-center p-1">
                  <div
                    className="w-full bg-gradient-to-t from-[#E44332] to-amber-500 rounded-t-md transition-all duration-500 shadow-xs"
                    style={{ height: `${d.percent}%` }}
                  />
                </div>
                <span className="text-xs font-bold text-slate-600 dark:text-slate-400">
                  {d.name}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Row 4: Projects Breakdown */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-stone-200 dark:border-slate-800 shadow-sm">
        <h3 className="text-base font-bold text-slate-800 dark:text-slate-100 mb-4 flex items-center space-x-2">
          <span>📁</span>
          <span>Project Workspaces Breakdown</span>
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Object.entries(projectCounts).map(([project, count]) => {
            const projPercent = total > 0 ? Math.round((count / total) * 100) : 0;
            return (
              <div key={project} className="p-4 rounded-xl bg-[#FFFDF9] dark:bg-slate-800/50 border border-stone-200/60 dark:border-slate-700/50 flex flex-col justify-between space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-lg">🚀</span>
                  <span className="text-xs font-extrabold text-[#E44332] dark:text-[#F87171] bg-[#FFF0ED] dark:bg-[#42100C]/60 px-2 py-0.5 rounded-full">
                    {projPercent}%
                  </span>
                </div>
                <div>
                  <span className="text-sm font-bold text-slate-800 dark:text-slate-200 block truncate">
                    {project}
                  </span>
                  <span className="text-xs text-slate-400">
                    {count} task{count > 1 ? 's' : ''} assigned
                  </span>
                </div>
                <div className="w-full bg-stone-200 dark:bg-slate-700 h-1.5 rounded-full overflow-hidden">
                  <div
                    className="bg-gradient-to-r from-[#E44332] to-amber-500 h-full rounded-full"
                    style={{ width: `${projPercent}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default AnalyticsView;

import { useState } from 'react';

const ProjectsView = ({ tasks, onSelectProject, onNewTaskWithProject }) => {
  const [newProjectName, setNewProjectName] = useState('');
  const [showNewModal, setShowNewModal] = useState(false);

  // Default known projects plus any custom projects found in tasks
  const knownProjects = [
    { name: 'Website Redesign', icon: '🚀', color: 'from-[#E44332] to-[#C53123]', description: 'Next-generation web portal & design overhaul.' },
    { name: 'Mobile App', icon: '📱', color: 'from-purple-600 to-pink-600', description: 'iOS & Android companion mobile application.' },
    { name: 'API Platform', icon: '⚡', color: 'from-emerald-600 to-teal-600', description: 'Scalable REST & GraphQL microservices.' },
    { name: 'General', icon: '📁', color: 'from-stone-600 to-stone-800', description: 'Miscellaneous tasks and administrative items.' },
  ];

  // Also include any project names present in user's tasks
  const taskProjectNames = Array.from(new Set(tasks.map((t) => t.project).filter(Boolean)));
  const allProjects = [...knownProjects];

  taskProjectNames.forEach((name) => {
    if (!allProjects.find((p) => p.name === name)) {
      allProjects.push({
        name,
        icon: '💼',
        color: 'from-amber-600 to-[#E44332]',
        description: 'Custom workspace project.'
      });
    }
  });

  const getProjectStats = (projectName) => {
    const projTasks = tasks.filter((t) => (t.project || 'General') === projectName);
    const total = projTasks.length;
    const completed = projTasks.filter((t) => t.status === 'Completed').length;
    const inProgress = projTasks.filter((t) => t.status === 'In Progress').length;
    const pending = projTasks.filter((t) => t.status === 'Pending').length;
    const percent = total > 0 ? Math.round((completed / total) * 100) : 0;

    return { total, completed, inProgress, pending, percent, tasks: projTasks };
  };

  const handleCreateProject = (e) => {
    e.preventDefault();
    if (!newProjectName.trim()) return;
    onNewTaskWithProject(newProjectName.trim());
    setShowNewModal(false);
    setNewProjectName('');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-slate-800 dark:text-slate-100">
            Workspace Projects
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Organize tasks into structured projects with milestone progress tracking.
          </p>
        </div>

        <button
          onClick={() => setShowNewModal(true)}
          className="px-4 py-2 bg-[#E44332] hover:bg-[#D33E31] text-white text-xs font-bold rounded-xl shadow-md shadow-[#E44332]/25 transition flex items-center space-x-1.5 self-start"
        >
          <span>+</span>
          <span>New Project</span>
        </button>
      </div>

      {/* Projects Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {allProjects.map((proj) => {
          const stats = getProjectStats(proj.name);

          return (
            <div
              key={proj.name}
              className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-stone-200 dark:border-slate-800 shadow-sm hover:shadow-md transition space-y-5"
            >
              <div className="flex items-start justify-between">
                <div className="flex items-center space-x-3.5">
                  <div className={`w-12 h-12 rounded-2xl bg-gradient-to-tr ${proj.color} flex items-center justify-center text-white text-xl shadow-md`}>
                    {proj.icon}
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-slate-800 dark:text-slate-100">
                      {proj.name}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                      {proj.description}
                    </p>
                  </div>
                </div>

                <span className="text-xs font-extrabold px-2.5 py-1 rounded-lg bg-stone-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                  {stats.total} task{stats.total !== 1 ? 's' : ''}
                </span>
              </div>

              {/* Progress Bar */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-600 dark:text-slate-400">
                    Project Progress
                  </span>
                  <span className="font-extrabold text-[#E44332] dark:text-[#F87171]">
                    {stats.percent}%
                  </span>
                </div>

                <div className="w-full h-3 bg-stone-100 dark:bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className={`h-full bg-gradient-to-r ${proj.color} rounded-full transition-all duration-500`}
                    style={{ width: `${stats.percent}%` }}
                  />
                </div>
              </div>

              {/* Stats badges & action buttons */}
              <div className="flex items-center justify-between pt-3 border-t border-stone-100 dark:border-slate-800 text-xs">
                <div className="flex items-center space-x-3 text-slate-500 dark:text-slate-400 font-medium">
                  <span>✓ {stats.completed} Done</span>
                  <span>⚡ {stats.inProgress} Active</span>
                  <span>⏳ {stats.pending} Todo</span>
                </div>

                <div className="flex items-center space-x-2">
                  <button
                    onClick={() => onNewTaskWithProject(proj.name)}
                    className="text-slate-500 dark:text-slate-400 hover:text-[#E44332] dark:hover:text-[#F87171] font-semibold text-xs px-2.5 py-1 rounded-lg hover:bg-stone-100 dark:hover:bg-slate-800 transition"
                  >
                    + Add Task
                  </button>
                  <button
                    onClick={() => onSelectProject(proj.name)}
                    className="bg-[#FFF0ED] dark:bg-[#42100C]/50 text-[#E44332] dark:text-[#F87171] font-bold text-xs px-3 py-1.5 rounded-lg border border-[#E44332]/30 hover:bg-[#FFE1DF] transition"
                  >
                    View Tasks →
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* New Project Modal */}
      {showNewModal && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-stone-200 dark:border-slate-800 p-6 max-w-md w-full animate-in fade-in zoom-in-95 duration-150">
            <h3 className="text-lg font-bold text-slate-800 dark:text-slate-100 mb-4">
              Create New Project
            </h3>
            <form onSubmit={handleCreateProject} className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                  Project Name
                </label>
                <input
                  type="text"
                  placeholder="e.g. AI Recommendation Engine"
                  value={newProjectName}
                  onChange={(e) => setNewProjectName(e.target.value)}
                  className="w-full px-4 py-2.5 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#E44332]"
                  required
                />
              </div>

              <div className="flex justify-end space-x-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-stone-100 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#E44332] hover:bg-[#D33E31] text-white text-xs font-bold rounded-xl shadow-md shadow-[#E44332]/25"
                >
                  Create & Add Task
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProjectsView;

import { useState } from 'react';

const ProjectsView = ({
  tasks,
  workspaceProjects = [],
  hiddenProjectNames = [],
  onSelectProject,
  onNewTaskWithProject,
  onCreateProject,
  onDeleteProject,
  canManageProjects = true,
}) => {
  const [newProjectName, setNewProjectName] = useState('');
  const [showNewModal, setShowNewModal] = useState(false);
  const [confirmDeleteProject, setConfirmDeleteProject] = useState(null);
  const [deletingProject, setDeletingProject] = useState(false);

  // Default known projects (excluding deleted ones) plus workspace-specific projects
  const knownProjects = [
    { name: 'Website Redesign', icon: '🚀', color: 'from-[#E44332] to-[#C53123]', description: 'Next-generation web portal & design overhaul.' },
    { name: 'Mobile App', icon: '📱', color: 'from-purple-600 to-pink-600', description: 'iOS & Android companion mobile application.' },
    { name: 'API Platform', icon: '⚡', color: 'from-emerald-600 to-teal-600', description: 'Scalable REST & GraphQL microservices.' },
    { name: 'General', icon: '📁', color: 'from-stone-600 to-stone-800', description: 'Miscellaneous tasks and administrative items.' },
  ].filter((p) => !hiddenProjectNames.includes(p.name));

  const allProjects = [...knownProjects];

  workspaceProjects.forEach((wp) => {
    if (wp?.name && !allProjects.find((p) => p.name === wp.name)) {
      allProjects.push({
        id: wp.id,
        name: wp.name,
        icon: wp.icon || '💼',
        color: wp.color || 'from-amber-600 to-[#E44332]',
        description: wp.description || 'Custom workspace project.',
      });
    }
  });

  // Also include any project names present in current workspace's tasks
  const taskProjectNames = Array.from(new Set(tasks.map((t) => t.project).filter(Boolean)));
  taskProjectNames.forEach((name) => {
    if (!allProjects.find((p) => p.name === name)) {
      allProjects.push({
        name,
        icon: '💼',
        color: 'from-amber-600 to-[#E44332]',
        description: 'Custom workspace project.',
      });
    }
  });

  const isGeneralHidden = hiddenProjectNames.includes('General');

  const getProjectStats = (projectName) => {
    const projTasks = tasks.filter((t) =>
      projectName === 'General'
        ? !t.project || t.project === 'General'
        : t.project === projectName
    );
    const total = projTasks.length;
    const completed = projTasks.filter((t) => t.status === 'Completed').length;
    const inProgress = projTasks.filter((t) => t.status === 'In Progress').length;
    const pending = projTasks.filter((t) => t.status === 'Pending').length;
    const percent = total > 0 ? Math.round((completed / total) * 100) : 0;

    return { total, completed, inProgress, pending, percent, tasks: projTasks };
  };

  const handleCreateProject = async (e) => {
    e.preventDefault();
    const cleanName = newProjectName.trim();
    if (!cleanName) return;
    if (onCreateProject) {
      await onCreateProject({ name: cleanName });
    }
    onNewTaskWithProject(cleanName);
    setShowNewModal(false);
    setNewProjectName('');
  };

  const handleConfirmDelete = async () => {
    if (!confirmDeleteProject || !onDeleteProject) return;
    setDeletingProject(true);
    try {
      await onDeleteProject(confirmDeleteProject);
      setConfirmDeleteProject(null);
    } finally {
      setDeletingProject(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-slate-800">
            Workspace Projects
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Organize tasks into structured projects with milestone progress tracking.
          </p>
        </div>

        {canManageProjects && (
          <button
            onClick={() => setShowNewModal(true)}
            className="px-4 py-2 bg-[#E44332] hover:bg-[#D33E31] text-white text-xs font-bold rounded-xl shadow-md shadow-[#E44332]/25 transition flex items-center space-x-1.5 self-start"
          >
            <span>+</span>
            <span>New Project</span>
          </button>
        )}
      </div>

      {/* Projects Grid */}
      {allProjects.length === 0 ? (
        <div className="bg-white rounded-2xl p-12 text-center border border-stone-200 space-y-3">
          <span className="text-3xl block">📁</span>
          <h4 className="text-base font-bold text-slate-800">No projects in this workspace</h4>
          <p className="text-xs text-slate-400">
            Create a project to organize your workspace tasks.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {allProjects.map((proj) => {
            const stats = getProjectStats(proj.name);

            return (
              <div
                key={proj.name}
                className="bg-white rounded-2xl p-6 border border-stone-200 shadow-sm hover:shadow-md transition space-y-5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center space-x-3.5 min-w-0">
                    <div className={`w-12 h-12 rounded-2xl bg-gradient-to-tr ${proj.color} flex items-center justify-center text-white text-xl shadow-md shrink-0`}>
                      {proj.icon}
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-base font-bold text-slate-800 truncate">
                        {proj.name}
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">
                        {proj.description}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center space-x-2 shrink-0">
                    <span className="text-xs font-extrabold px-2.5 py-1 rounded-lg bg-stone-100 text-slate-700">
                      {stats.total} task{stats.total !== 1 ? 's' : ''}
                    </span>
                    {canManageProjects && onDeleteProject && (
                      <button
                        onClick={() => setConfirmDeleteProject({ ...proj, taskCount: stats.total })}
                        className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 transition"
                        title={`Delete ${proj.name}`}
                      >
                        Delete
                      </button>
                    )}
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-600">
                      Project Progress
                    </span>
                    <span className="font-extrabold text-[#E44332]">
                      {stats.percent}%
                    </span>
                  </div>

                  <div className="w-full h-3 bg-stone-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full bg-gradient-to-r ${proj.color} rounded-full transition-all duration-500`}
                      style={{ width: `${stats.percent}%` }}
                    />
                  </div>
                </div>

                {/* Stats badges & action buttons */}
                <div className="flex items-center justify-between pt-3 border-t border-stone-100 text-xs">
                  <div className="flex items-center space-x-3 text-slate-500 font-medium">
                    <span>✓ {stats.completed} Done</span>
                    <span>⚡ {stats.inProgress} Active</span>
                    <span>⏳ {stats.pending} Todo</span>
                  </div>

                  <div className="flex items-center space-x-2">
                    <button
                      onClick={() => onNewTaskWithProject(proj.name)}
                      className="text-slate-500 hover:text-[#E44332] font-semibold text-xs px-2.5 py-1 rounded-lg hover:bg-stone-100 transition"
                    >
                      + Add Task
                    </button>
                    <button
                      onClick={() => onSelectProject(proj.name)}
                      className="bg-[#FFF0ED] text-[#E44332] font-bold text-xs px-3 py-1.5 rounded-lg border border-[#E44332]/30 hover:bg-[#FFE1DF] transition"
                    >
                      View Tasks →
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* New Project Modal */}
      {showNewModal && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-stone-200 p-6 max-w-md w-full animate-in fade-in zoom-in-95 duration-150">
            <h3 className="text-lg font-bold text-slate-800 mb-4">
              Create New Project
            </h3>
            <form onSubmit={handleCreateProject} className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                  Project Name
                </label>
                <input
                  type="text"
                  placeholder="e.g. AI Recommendation Engine"
                  value={newProjectName}
                  onChange={(e) => setNewProjectName(e.target.value)}
                  className="w-full px-4 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#E44332]"
                  required
                />
              </div>

              <div className="flex justify-end space-x-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-stone-100"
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

      {/* Delete Project Confirmation Modal */}
      {confirmDeleteProject && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-stone-200 p-6 max-w-md w-full space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <h3 className="text-lg font-bold text-slate-900">
              Delete Project?
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Are you sure you want to delete <strong>{confirmDeleteProject.name}</strong>?
              {confirmDeleteProject.taskCount > 0
                ? confirmDeleteProject.name === 'General' || isGeneralHidden
                  ? ` Its ${confirmDeleteProject.taskCount} task${confirmDeleteProject.taskCount !== 1 ? 's' : ''} will remain in your workspace without a project.`
                  : ` Its ${confirmDeleteProject.taskCount} task${confirmDeleteProject.taskCount !== 1 ? 's' : ''} will be moved to General.`
                : ' This project will be removed from this workspace.'}
            </p>
            <div className="flex justify-end space-x-2 pt-2">
              <button
                type="button"
                disabled={deletingProject}
                onClick={() => setConfirmDeleteProject(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-stone-100"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletingProject}
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-xs font-bold transition"
              >
                {deletingProject ? 'Deleting...' : 'Delete Project'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProjectsView;

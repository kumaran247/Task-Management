import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useWorkspace } from '../context/WorkspaceContext';
import Sidebar from '../components/Sidebar';
import TopNavbar from '../components/TopNavbar';
import TaskCard from '../components/TaskCard';
import TaskForm from '../components/TaskForm';
import KanbanBoard from '../components/KanbanBoard';
import CalendarView from '../components/CalendarView';
import AnalyticsView from '../components/AnalyticsView';
import AIAssistant from '../components/AIAssistant';
import ProjectsView from '../components/ProjectsView';
import PieChart from '../components/PieChart';
import WorkspaceManager from '../components/WorkspaceManager';
import ProfileSettingsView from '../components/profile/ProfileSettingsView';

const Dashboard = () => {
  const [currentTab, setCurrentTab] = useState('dashboard');
  const [openCreateWorkspace, setOpenCreateWorkspace] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Filters & Search
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [priorityFilter, setPriorityFilter] = useState('All');
  const [selectedProject, setSelectedProject] = useState('All');
  const [selectedTag, setSelectedTag] = useState('All');

  // Modal states
  const [showForm, setShowForm] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [formDefaultStatus, setFormDefaultStatus] = useState('Pending');
  const [formDefaultDate, setFormDefaultDate] = useState('');
  const [formDefaultProject, setFormDefaultProject] = useState('General');

  const [actionError, setActionError] = useState('');
  const [commentTaskId, setCommentTaskId] = useState(null);
  const [commentText, setCommentText] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);
  const [syncingLocalTasks, setSyncingLocalTasks] = useState(false);

  const { user, isAuthenticated, logout } = useAuth();
  const {
    activeWorkspaceId,
    activeWorkspace,
    activeRole,
    members = [],
    isActiveWorkspaceDeactivated,
    setWorkspaceActivation,
    tasks,
    projects: workspaceProjects,
    hiddenProjectNames = [],
    workspacesLoading,
    tasksLoading,
    workspaceError,
    clearWorkspaceError,
    unsyncedLocalTasksCount = 0,
    syncLocalTasksToServer,
    canDeleteTasks,
    canManageProjects,
    createTask,
    addMultipleTasks,
    updateTask,
    addTaskComment,
    deleteTask,
    createProject,
    deleteProject,
  } = useWorkspace();

  const navigate = useNavigate();

  useEffect(() => {
    if (!isAuthenticated) {
      navigate('/login', { replace: true });
    }
  }, [isAuthenticated, navigate]);

  // Reset filters and open modals whenever active workspace changes so no data mixes
  useEffect(() => {
    setSearchTerm('');
    setStatusFilter('All');
    setPriorityFilter('All');
    setSelectedProject('All');
    setSelectedTag('All');
    setEditingTask(null);
    setShowForm(false);
    setCommentTaskId(null);
    setCommentText('');
    setActionError('');
  }, [activeWorkspaceId]);

  const handleCreateTask = async (taskData) => {
    setActionError('');
    try {
      await createTask(taskData);
      setShowForm(false);
    } catch (error) {
      console.error('Error creating task:', error);
      setActionError(error?.message || 'Failed to create task.');
    }
  };

  const handleUpdateTask = async (taskData) => {
    if (!editingTask?._id) return;
    setActionError('');
    try {
      await updateTask(editingTask._id, taskData, editingTask);
      setEditingTask(null);
      setShowForm(false);
    } catch (error) {
      console.error('Error updating task:', error);
      setActionError(error?.message || 'Failed to update task.');
    }
  };

  const handleStatusChange = async (taskId, newStatus) => {
    setActionError('');
    const prevTask = tasks.find((t) => t._id === taskId) || null;
    try {
      await updateTask(taskId, { status: newStatus }, prevTask);
    } catch (error) {
      console.error('Error updating status:', error);
      setActionError(error?.message || 'Failed to update task status.');
    }
  };

  const handleDeleteTask = async (taskId) => {
    if (!canDeleteTasks) {
      setActionError('Only workspace Owners and Admins can delete tasks in a shared workspace.');
      return;
    }
    if (window.confirm('Are you sure you want to delete this task?')) {
      setActionError('');
      try {
        await deleteTask(taskId);
      } catch (error) {
        console.error('Error deleting task:', error);
        setActionError(error?.message || 'Failed to delete task (check your permissions).');
      }
    }
  };

  const handleAddMultipleTasks = async (tasksArray) => {
    setActionError('');
    try {
      await addMultipleTasks(tasksArray);
    } catch (error) {
      console.error('Error importing tasks:', error);
      setActionError(error?.message || 'Failed to import AI tasks.');
    }
  };

  const handleEditTask = (task) => {
    setEditingTask(task);
    setFormDefaultStatus(task.status);
    setFormDefaultProject(task.project || 'General');
    setShowForm(true);
  };

  const handleFormSubmit = (taskData) => {
    if (editingTask) {
      handleUpdateTask(taskData);
    } else {
      handleCreateTask(taskData);
    }
  };

  const openNewTaskModal = (status = 'Pending', date = '', project = 'General') => {
    if (isActiveWorkspaceDeactivated || !activeWorkspace) {
      setCurrentTab('workspaces');
      return;
    }
    setEditingTask(null);
    setFormDefaultStatus(status);
    setFormDefaultDate(date);
    setFormDefaultProject(project);
    setShowForm(true);
  };

  // Filter tasks
  const filteredTasks = tasks.filter((task) => {
    if (searchTerm) {
      const q = searchTerm.toLowerCase();
      const matchTitle = (task.title || '').toLowerCase().includes(q);
      const matchDesc = task.description && task.description.toLowerCase().includes(q);
      const matchProject = task.project && task.project.toLowerCase().includes(q);
      const matchTags = task.tags && task.tags.some((tag) => tag.toLowerCase().includes(q));
      if (!matchTitle && !matchDesc && !matchProject && !matchTags) return false;
    }

    if (statusFilter !== 'All' && task.status !== statusFilter) return false;
    if (priorityFilter !== 'All' && task.priority !== priorityFilter) return false;
    if (selectedProject !== 'All' && (task.project || 'General') !== selectedProject) return false;
    if (selectedTag !== 'All' && (!task.tags || !task.tags.includes(selectedTag))) return false;

    return true;
  });

  // Calculate Overdue & Stats
  const todayStr = new Date().toISOString().split('T')[0];
  const overdueTasks = tasks.filter(
    (t) => t.dueDate && t.status !== 'Completed' && new Date(t.dueDate) < new Date(todayStr)
  );

  const stats = {
    total: tasks.length,
    pending: tasks.filter((t) => t.status === 'Pending').length,
    inProgress: tasks.filter((t) => t.status === 'In Progress').length,
    completed: tasks.filter((t) => t.status === 'Completed').length,
  };

  // Extract all unique tags & project names for current workspace
  const allTags = Array.from(
    new Set(tasks.flatMap((t) => t.tags || []).filter(Boolean))
  );

  const filterProjectOptions = Array.from(
    new Set([
      ...['General', 'Website Redesign', 'Mobile App', 'API Platform', 'Marketing Q3'].filter(
        (name) => !hiddenProjectNames.includes(name)
      ),
      ...workspaceProjects.map((p) => p?.name).filter(Boolean),
      ...tasks.map((t) => t.project).filter(Boolean),
    ])
  );

  const loading = workspacesLoading || tasksLoading;

  if (loading && !activeWorkspace) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="flex items-center space-x-3 text-slate-600">
          <span className="animate-spin text-2xl">⚡</span>
          <span className="text-sm font-bold">Loading TaskFlow workspace...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex transition-colors duration-200">
      {/* 1. Sidebar */}
      <Sidebar
        currentTab={currentTab}
        setCurrentTab={setCurrentTab}
        selectedProject={selectedProject}
        setSelectedProject={setSelectedProject}
        isOpen={sidebarOpen}
        setIsOpen={setSidebarOpen}
        onOpenCreateWorkspace={() => {
          setOpenCreateWorkspace(true);
          setCurrentTab('workspaces');
          if (window.innerWidth < 1024) setSidebarOpen(false);
        }}
      />

      {/* 2. Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Navbar */}
        <TopNavbar
          onOpenSidebar={() => setSidebarOpen(true)}
          searchTerm={searchTerm}
          setSearchTerm={setSearchTerm}
          onNewTask={() => openNewTaskModal()}
          tasks={tasks}
          onNotificationClick={(t, notif) => {
            if (notif?.isComment && activeWorkspace?.type !== 'personal') {
              setCommentText('');
              setCommentTaskId(t._id);
            } else {
              handleEditTask(t);
            }
          }}
          setCurrentTab={setCurrentTab}
        />

        {/* Workspace Body */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto space-y-6">
          {/* Workspace / Action Error Alert */}
          {(actionError || workspaceError) && (
            <div className="bg-rose-50 border border-rose-200 text-rose-700 px-4 py-3 rounded-xl text-xs font-semibold flex items-center justify-between">
              <span>⚠️ {actionError || workspaceError}</span>
              <button
                onClick={() => {
                  setActionError('');
                  clearWorkspaceError();
                }}
                className="ml-4 font-bold opacity-70 hover:opacity-100"
              >
                ✕
              </button>
            </div>
          )}

          {/* Optional Explicit Local-to-Server Task Migration Banner */}
          {unsyncedLocalTasksCount > 0 && !workspaceError && (
            <div className="bg-amber-50 border border-amber-200 text-amber-900 px-4 py-3 rounded-xl text-xs font-semibold flex flex-wrap items-center justify-between gap-3">
              <span>
                Found {unsyncedLocalTasksCount} local-only browser task
                {unsyncedLocalTasksCount === 1 ? '' : 's'} for your account that have not been uploaded to the server database yet.
              </span>
              <button
                type="button"
                disabled={syncingLocalTasks}
                onClick={async () => {
                  setActionError('');
                  setSyncingLocalTasks(true);
                  try {
                    await syncLocalTasksToServer();
                  } catch (err) {
                    setActionError(err?.message || 'Failed to sync local tasks to server.');
                  } finally {
                    setSyncingLocalTasks(false);
                  }
                }}
                className="px-3 py-1.5 rounded-lg bg-[#E44332] hover:bg-[#c83728] text-white font-bold transition disabled:opacity-60"
              >
                {syncingLocalTasks ? 'Syncing...' : 'Sync Local Tasks to Server'}
              </button>
            </div>
          )}

          {/* Workspace Deactivated / Unavailable Lock Screen */}
          {(isActiveWorkspaceDeactivated || !activeWorkspace) &&
            currentTab !== 'workspaces' &&
            currentTab !== 'profile' && (
              <div className="bg-white rounded-2xl p-10 border border-amber-200 shadow-sm text-center max-w-xl mx-auto space-y-4">
                <span className="text-3xl block">⏸️</span>
                <h2 className="text-xl font-extrabold text-slate-900">
                  {isActiveWorkspaceDeactivated && activeWorkspace
                    ? `"${activeWorkspace.name}" is Deactivated`
                    : 'No Active Workspace'}
                </h2>
                <p className="text-xs text-slate-500 leading-relaxed">
                  {isActiveWorkspaceDeactivated && activeWorkspace
                    ? 'This workspace is saved in your list, but cannot be used until you set it back to Active.'
                    : 'Create a shared workspace or restore your Personal Workspace to manage tasks and projects.'}
                </p>
                <div className="flex flex-wrap justify-center gap-2.5 pt-1">
                  {isActiveWorkspaceDeactivated && activeWorkspace && (
                    <button
                      type="button"
                      onClick={() => setWorkspaceActivation(activeWorkspace.id, true)}
                      className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl transition"
                    >
                      Set Workspace to Active
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setCurrentTab('workspaces')}
                    className="px-4 py-2 bg-[#E44332] hover:bg-[#D33E31] text-white text-xs font-bold rounded-xl transition"
                  >
                    Open Workspaces
                  </button>
                </div>
              </div>
            )}

          {/* TAB 1: DASHBOARD OVERVIEW */}
          {currentTab === 'dashboard' && !isActiveWorkspaceDeactivated && activeWorkspace && (
            <div className="space-y-6">
              {/* Greeting & Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-white border border-stone-200 text-slate-700">
                      {activeWorkspace?.type === 'personal' ? '🔒 Personal Workspace' : `👥 ${activeWorkspace?.name || 'Shared Workspace'}`}
                    </span>
                    {activeWorkspace?.type === 'shared' && (
                      <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-[#FFF0ED] text-[#E44332]">
                        {activeRole}
                      </span>
                    )}
                  </div>
                  <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                    Good day, {user?.displayName || user?.name || 'User'} 👋
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-500 mt-1">
                    Here is an overview of your productivity metrics and active milestones.
                  </p>
                </div>
                <div className="flex items-center space-x-2">
                  <button
                    onClick={() => setCurrentTab('workspaces')}
                    className="px-3.5 py-2 bg-white border border-slate-200 text-slate-700 rounded-xl text-xs font-semibold hover:bg-slate-100 transition"
                  >
                    👥 Manage Workspaces
                  </button>
                  <button
                    onClick={() => setCurrentTab('kanban')}
                    className="px-3.5 py-2 bg-white border border-slate-200 text-slate-700 rounded-xl text-xs font-semibold hover:bg-slate-100 transition"
                  >
                    📌 Kanban View
                  </button>
                </div>
              </div>

              {/* Overdue Alert Banner */}
              {overdueTasks.length > 0 && (
                <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-700 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                  <div className="flex items-center space-x-3">
                    <span className="text-2xl">⚠️</span>
                    <div>
                      <h4 className="text-xs font-bold uppercase tracking-wider">
                        Attention Required
                      </h4>
                      <p className="text-xs">
                        You have <strong>{overdueTasks.length} overdue task{overdueTasks.length > 1 ? 's' : ''}</strong> that require your immediate action.
                      </p>
                    </div>
                  </div>

                  <button
                    onClick={() => {
                      setStatusFilter('Pending');
                      setCurrentTab('tasks');
                    }}
                    className="text-xs font-bold px-3 py-1.5 rounded-lg bg-rose-600 text-white hover:bg-rose-700 transition shrink-0"
                  >
                    Review Overdue Tasks →
                  </button>
                </div>
              )}

              {/* Stats Cards */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
                  <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Total Tasks</span>
                  <div className="text-2xl sm:text-3xl font-extrabold text-slate-800 mt-1">{stats.total}</div>
                  <div className="text-xs text-[#E44332] mt-2 font-medium">Active items</div>
                </div>

                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
                  <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Pending</span>
                  <div className="text-2xl sm:text-3xl font-extrabold text-amber-500 mt-1">{stats.pending}</div>
                  <div className="text-xs text-amber-600 mt-2 font-medium">To be started</div>
                </div>

                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
                  <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">In Progress</span>
                  <div className="text-2xl sm:text-3xl font-extrabold text-[#E44332] mt-1">{stats.inProgress}</div>
                  <div className="text-xs text-[#E44332] mt-2 font-medium">Under active work</div>
                </div>

                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
                  <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Completed</span>
                  <div className="text-2xl sm:text-3xl font-extrabold text-emerald-500 mt-1">{stats.completed}</div>
                  <div className="text-xs text-emerald-600 mt-2 font-medium">Finished milestones</div>
                </div>
              </div>

              {/* Visual Status Pie / Donut Chart Card */}
              {stats.total > 0 && (
                <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <h3 className="text-base font-bold text-slate-800 flex items-center space-x-2">
                        <span>🥧</span>
                        <span>Status Distribution & Capacity</span>
                      </h3>
                      <p className="text-xs text-slate-400">Real-time status breakdown with completion metrics</p>
                    </div>
                    <button
                      onClick={() => setCurrentTab('analytics')}
                      className="text-xs font-bold text-[#E44332] hover:underline"
                    >
                      Full Analytics →
                    </button>
                  </div>

                  <div className="flex flex-col sm:flex-row items-center justify-around gap-6">
                    <PieChart
                      data={[
                        { label: 'Completed', value: stats.completed, color: '#10B981', gradient: ['#34D399', '#059669'] },
                        { label: 'In Progress', value: stats.inProgress, color: '#E44332', gradient: ['#F87168', '#DC2626'] },
                        { label: 'Pending', value: stats.pending, color: '#F59E0B', gradient: ['#FBBF24', '#D97706'] },
                      ]}
                      size={180}
                      donut={true}
                      innerRadiusRatio={0.62}
                      centerLabel={`${stats.total} Total`}
                    />

                    {/* Quick Metric Pills */}
                    <div className="space-y-3 w-full sm:w-64 text-xs font-medium">
                      <div className="flex items-center justify-between p-2.5 rounded-xl bg-emerald-50 border border-emerald-200">
                        <span className="text-emerald-700">Completion Rate</span>
                        <strong className="text-emerald-700 font-bold">
                          {stats.total > 0 ? Math.round((stats.completed / stats.total) * 100) : 0}%
                        </strong>
                      </div>

                      <div className="flex items-center justify-between p-2.5 rounded-xl bg-[#FFF0ED] border border-[#E44332]/30">
                        <span className="text-[#E44332]">In Progress</span>
                        <strong className="text-[#E44332] font-bold">{stats.inProgress} tasks</strong>
                      </div>

                      <div className="flex items-center justify-between p-2.5 rounded-xl bg-amber-50 border border-amber-200">
                        <span className="text-amber-700">Pending Backlog</span>
                        <strong className="text-amber-700 font-bold">{stats.pending} tasks</strong>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Recent Tasks List */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-bold text-slate-800">
                    Recent Workspace Tasks
                  </h3>
                  <button
                    onClick={() => setCurrentTab('tasks')}
                    className="text-xs text-[#E44332] font-semibold hover:underline"
                  >
                    View all ({tasks.length}) →
                  </button>
                </div>

                {tasksLoading ? (
                  <div className="bg-white rounded-2xl p-10 text-center border border-slate-200 text-slate-400 text-xs font-semibold">
                    Syncing workspace tasks...
                  </div>
                ) : tasks.length === 0 ? (
                  <div className="bg-white rounded-2xl p-12 text-center border border-slate-200 space-y-3">
                    <span className="text-3xl block">🚀</span>
                    <h4 className="text-base font-bold text-slate-800">No tasks in this workspace yet</h4>
                    <p className="text-xs text-slate-400 max-w-sm mx-auto">
                      Create your first task or use the TaskFlow AI Assistant to automatically break down a project goal.
                    </p>
                    <div className="flex items-center justify-center space-x-3 pt-2">
                      <button
                        onClick={() => openNewTaskModal()}
                        className="px-4 py-2 bg-[#E44332] text-white text-xs font-bold rounded-xl shadow-md"
                      >
                        + Create First Task
                      </button>
                      <button
                        onClick={() => setCurrentTab('ai')}
                        className="px-4 py-2 bg-[#FFF0ED] text-[#E44332] border border-[#E44332]/30 text-xs font-bold rounded-xl"
                      >
                        🤖 Ask AI Assistant
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {tasks.slice(0, 6).map((task) => (
                      <TaskCard
                        key={task._id}
                        task={task}
                        onEdit={handleEditTask}
                        onDelete={handleDeleteTask}
                        onComment={(t) => {
                          setCommentText('');
                          setCommentTaskId(t._id);
                        }}
                        onStatusChange={handleStatusChange}
                        canDelete={canDeleteTasks}
                        showComments={activeWorkspace?.type !== 'personal'}
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: MY TASKS */}
          {currentTab === 'tasks' && !isActiveWorkspaceDeactivated && activeWorkspace && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-extrabold text-slate-900">
                    {activeWorkspace?.type === 'shared' ? `${activeWorkspace.name} Tasks` : 'My Tasks'}
                  </h1>
                  <p className="text-xs text-slate-400">
                    Filter, search, and manage all tasks inside this workspace.
                  </p>
                </div>

                <button
                  onClick={() => openNewTaskModal()}
                  className="px-4 py-2 bg-[#E44332] hover:bg-[#D33E31] text-white text-xs font-bold rounded-xl shadow-md shadow-[#E44332]/25 transition self-start"
                >
                  + Add Task
                </button>
              </div>

              {/* Filters Bar */}
              <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">Status</label>
                    <select
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl text-slate-900"
                    >
                      <option value="All">All Statuses</option>
                      <option value="Pending">Pending</option>
                      <option value="In Progress">In Progress</option>
                      <option value="Completed">Completed</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">Priority</label>
                    <select
                      value={priorityFilter}
                      onChange={(e) => setPriorityFilter(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl text-slate-900"
                    >
                      <option value="All">All Priorities</option>
                      <option value="High">High</option>
                      <option value="Medium">Medium</option>
                      <option value="Low">Low</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">Project</label>
                    <select
                      value={selectedProject}
                      onChange={(e) => setSelectedProject(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl text-slate-900"
                    >
                      <option value="All">All Projects</option>
                      {filterProjectOptions.map((projName) => (
                        <option key={projName} value={projName}>{projName}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">Tag</label>
                    <select
                      value={selectedTag}
                      onChange={(e) => setSelectedTag(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl text-slate-900"
                    >
                      <option value="All">All Tags</option>
                      {allTags.map((tag) => (
                        <option key={tag} value={tag}>{tag}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Reset Filters */}
                {(statusFilter !== 'All' || priorityFilter !== 'All' || selectedProject !== 'All' || selectedTag !== 'All' || searchTerm) && (
                  <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
                    <span className="text-slate-400">
                      Showing {filteredTasks.length} of {tasks.length} tasks
                    </span>
                    <button
                      onClick={() => {
                        setStatusFilter('All');
                        setPriorityFilter('All');
                        setSelectedProject('All');
                        setSelectedTag('All');
                        setSearchTerm('');
                      }}
                      className="text-[#E44332] hover:underline font-semibold"
                    >
                      Reset all filters
                    </button>
                  </div>
                )}
              </div>

              {/* Task Grid */}
              {filteredTasks.length === 0 ? (
                <div className="bg-white rounded-2xl p-12 text-center border border-slate-200 text-slate-400">
                  No matching tasks found. Adjust your search or filters.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {filteredTasks.map((task) => (
                    <TaskCard
                      key={task._id}
                      task={task}
                      onEdit={handleEditTask}
                      onDelete={handleDeleteTask}
                      onComment={(t) => {
                        setCommentText('');
                        setCommentTaskId(t._id);
                      }}
                      onStatusChange={handleStatusChange}
                      canDelete={canDeleteTasks}
                      showComments={activeWorkspace?.type !== 'personal'}
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: PROJECTS */}
          {currentTab === 'projects' && !isActiveWorkspaceDeactivated && activeWorkspace && (
            <ProjectsView
              tasks={tasks}
              workspaceProjects={workspaceProjects}
              hiddenProjectNames={hiddenProjectNames}
              onCreateProject={createProject}
              onDeleteProject={async (proj) => {
                setActionError('');
                try {
                  await deleteProject(proj.name, proj.id);
                  if (selectedProject === proj.name) {
                    setSelectedProject('All');
                  }
                } catch (err) {
                  console.error('Error deleting project:', err);
                  setActionError(err?.message || 'Failed to delete project.');
                }
              }}
              canManageProjects={canManageProjects}
              onSelectProject={(proj) => {
                setSelectedProject(proj);
                setCurrentTab('tasks');
              }}
              onNewTaskWithProject={(proj) => openNewTaskModal('Pending', '', proj)}
            />
          )}

          {/* TAB 4: KANBAN BOARD */}
          {currentTab === 'kanban' && !isActiveWorkspaceDeactivated && activeWorkspace && (
            <div className="space-y-4">
              <div>
                <h1 className="text-2xl font-extrabold text-slate-900">
                  Kanban Board
                </h1>
                <p className="text-xs text-slate-400">
                  Drag and drop tasks between columns to update their completion status in real-time.
                </p>
              </div>

              <KanbanBoard
                tasks={tasks}
                onEdit={handleEditTask}
                onDelete={handleDeleteTask}
                onStatusChange={handleStatusChange}
                onNewTaskWithStatus={(status) => openNewTaskModal(status)}
                onViewDetails={(id) => navigate(`/tasks/${id}`)}
                canDelete={canDeleteTasks}
                showComments={activeWorkspace?.type !== 'personal'}
              />
            </div>
          )}

          {/* TAB 5: CALENDAR */}
          {currentTab === 'calendar' && !isActiveWorkspaceDeactivated && activeWorkspace && (
            <div className="space-y-4">
              <div>
                <h1 className="text-2xl font-extrabold text-slate-900">
                  Calendar Schedule
                </h1>
                <p className="text-xs text-slate-400">
                  Monthly timeline view of deadlines and scheduled deliverables.
                </p>
              </div>

              <CalendarView
                tasks={tasks}
                onEdit={handleEditTask}
                onViewDetails={(id) => navigate(`/tasks/${id}`)}
                onNewTaskWithDate={(dateStr) => openNewTaskModal('Pending', dateStr)}
              />
            </div>
          )}

          {/* TAB 6: ANALYTICS */}
          {currentTab === 'analytics' && !isActiveWorkspaceDeactivated && activeWorkspace && (
            <AnalyticsView
              tasks={tasks}
              onFilterTasks={({ status, priority, project }) => {
                setStatusFilter(status || 'All');
                setPriorityFilter(priority || 'All');
                setSelectedProject(project || 'All');
                setSelectedTag('All');
                setCurrentTab('tasks');
              }}
              onNewTask={() => openNewTaskModal()}
            />
          )}

          {/* TAB 7: AI ASSISTANT */}
          {currentTab === 'ai' && !isActiveWorkspaceDeactivated && activeWorkspace && (
            <AIAssistant
              onAddMultipleTasks={handleAddMultipleTasks}
              onAddTask={handleCreateTask}
            />
          )}

          {/* TAB 8: WORKSPACE MANAGEMENT */}
          {currentTab === 'workspaces' && (
            <WorkspaceManager
              openCreateInitially={openCreateWorkspace}
              onResetOpenCreate={() => setOpenCreateWorkspace(false)}
            />
          )}

          {/* TAB 9: PROFILE / SETTINGS */}
          {currentTab === 'profile' && (
            <ProfileSettingsView
              projectCount={filterProjectOptions.length}
              onNavigateTab={setCurrentTab}
            />
          )}
        </main>
      </div>

      {/* Task Creation & Editing Modal */}
      {showForm && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 p-6 sm:p-8 max-w-lg w-full max-h-[90vh] overflow-y-auto animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-xl font-bold text-slate-900">
                {editingTask ? 'Edit Task' : 'Create New Task'}
              </h2>
              <button
                onClick={() => {
                  setShowForm(false);
                  setEditingTask(null);
                }}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg text-sm"
              >
                ✕
              </button>
            </div>

            <TaskForm
              onSubmit={handleFormSubmit}
              initialData={editingTask}
              onCancel={() => {
                setShowForm(false);
                setEditingTask(null);
              }}
              defaultStatus={formDefaultStatus}
              defaultDate={formDefaultDate}
              defaultProject={formDefaultProject}
              workspaceProjects={workspaceProjects}
              hiddenProjectNames={hiddenProjectNames}
              isSharedWorkspace={activeWorkspace?.type === 'shared'}
              workspaceMembers={members}
            />
          </div>
        </div>
      )}

      {/* Task Comment & Team Communication Modal */}
      {(() => {
        const activeCommentTask = commentTaskId
          ? tasks.find((t) => t._id === commentTaskId) || null
          : null;
        if (!activeCommentTask) return null;

        const handlePostQuickComment = async (e) => {
          e.preventDefault();
          if (!commentText.trim()) return;
          setActionError('');
          setSubmittingComment(true);
          try {
            await addTaskComment(activeCommentTask._id, activeCommentTask, commentText);
            setCommentText('');
          } catch (err) {
            console.error('Error posting comment:', err);
            setActionError(err?.message || 'Failed to post comment.');
          } finally {
            setSubmittingComment(false);
          }
        };

        return (
          <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-2xl shadow-2xl border border-stone-200 p-6 max-w-lg w-full max-h-[85vh] flex flex-col space-y-4">
              <div className="flex items-start justify-between gap-3 border-b border-stone-100 pb-3">
                <div className="min-w-0">
                  <div className="flex items-center space-x-2">
                    <span className="text-base">💬</span>
                    <h2 className="text-lg font-bold text-slate-900 truncate">
                      {activeCommentTask.title}
                    </h2>
                  </div>
                  {(activeCommentTask.assignedToName || activeCommentTask.assignedToEmail) && (
                    <span className="text-xs text-slate-500 block mt-0.5">
                      Assigned to:{' '}
                      <strong>
                        {activeCommentTask.assignedToName || activeCommentTask.assignedToEmail}
                      </strong>
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setCommentTaskId(null);
                    setCommentText('');
                  }}
                  className="text-slate-400 hover:text-slate-600 p-1 rounded-lg text-sm"
                >
                  ✕
                </button>
              </div>

              {/* Existing Comment Messages */}
              <div className="flex-1 overflow-y-auto space-y-3 pr-1 min-h-[160px] max-h-72">
                {(!activeCommentTask.comments || activeCommentTask.comments.length === 0) ? (
                  <div className="text-center py-8 text-slate-400 text-xs">
                    No messages yet. Start communicating with your team!
                  </div>
                ) : (
                  activeCommentTask.comments.map((c, idx) => (
                    <div
                      key={idx}
                      className="p-3 rounded-xl bg-stone-50 border border-stone-200/80 space-y-1"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-800">
                          {c.user || 'Member'}
                        </span>
                        <span className="text-[10px] text-slate-400">
                          {c.createdAt
                            ? new Date(c.createdAt).toLocaleString([], {
                                dateStyle: 'short',
                                timeStyle: 'short',
                              })
                            : ''}
                        </span>
                      </div>
                      <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-wrap">
                        {c.text}
                      </p>
                    </div>
                  ))
                )}
              </div>

              {/* Post Message Form */}
              <form onSubmit={handlePostQuickComment} className="space-y-2 pt-2 border-t border-stone-100">
                <textarea
                  placeholder="Write a message to your team..."
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  rows="2"
                  className="w-full px-3.5 py-2 text-xs bg-stone-50 border border-stone-200 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#E44332] resize-none"
                />
                <div className="flex justify-end space-x-2">
                  <button
                    type="button"
                    onClick={() => {
                      setCommentTaskId(null);
                      setCommentText('');
                    }}
                    className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-stone-100"
                  >
                    Close
                  </button>
                  <button
                    type="submit"
                    disabled={submittingComment || !commentText.trim()}
                    className="px-4 py-2 bg-[#E44332] hover:bg-[#D33E31] disabled:opacity-50 text-white text-xs font-bold rounded-xl shadow-md shadow-[#E44332]/25 transition"
                  >
                    {submittingComment ? 'Sending...' : 'Send Message'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        );
      })()}
    </div>
  );
};

export default Dashboard;

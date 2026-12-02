import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { taskAPI } from '../services/api';
import { getUserIdentityKey, readUserTasks, writeUserTasks } from '../utils/taskStorage';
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

const Dashboard = () => {
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [currentTab, setCurrentTab] = useState('dashboard');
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

  const [avatarError, setAvatarError] = useState(false);

  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();
  const activeUserKey = getUserIdentityKey(user);
  const activeUserKeyRef = useRef(activeUserKey);
  activeUserKeyRef.current = activeUserKey;

  useEffect(() => {
    if (!isAuthenticated || !activeUserKey) {
      setTasks([]);
      setLoading(false);
      navigate('/login', { replace: true });
      return;
    }

    // Reset transient UI state immediately when active account changes
    setTasks([]);
    setLoading(true);
    setAvatarError(false);
    setEditingTask(null);
    setShowForm(false);
    fetchTasks(user, activeUserKey);
  }, [isAuthenticated, activeUserKey, navigate]);

  const fetchTasks = async (targetUser = user, targetKey = activeUserKey) => {
    if (!targetKey) {
      setTasks([]);
      setLoading(false);
      return;
    }

    // Firebase Google sessions store tasks strictly per Firebase UID (not Express JWT backend)
    if (targetUser?.provider === 'google') {
      const local = readUserTasks(targetUser);
      if (activeUserKeyRef.current !== targetKey) return;
      setTasks(local);
      setLoading(false);
      return;
    }

    try {
      const response = await taskAPI.getAll();
      if (activeUserKeyRef.current !== targetKey) return;
      if (response?.data && Array.isArray(response.data)) {
        setTasks(response.data);
        writeUserTasks(targetUser, response.data);
      } else {
        setTasks(readUserTasks(targetUser));
      }
      setLoading(false);
    } catch (error) {
      if (activeUserKeyRef.current !== targetKey) return;
      console.warn('Backend API offline, utilizing persistent local storage:', error);
      setTasks(readUserTasks(targetUser));
      setLoading(false);
    }
  };

  const handleCreateTask = async (taskData) => {
    const targetUser = user;
    const targetKey = activeUserKey;
    if (!targetKey) return;
    try {
      let createdTask = null;
      if (targetUser?.provider !== 'google') {
        try {
          const res = await taskAPI.create(taskData);
          if (res?.data) {
            createdTask = res.data;
          }
        } catch (err) {
          console.warn('API sync fallback:', err);
        }
      }
      if (activeUserKeyRef.current !== targetKey) return;
      const newTask = createdTask || {
        _id: 'task-' + Date.now(),
        ...taskData,
        createdAt: new Date().toISOString(),
      };
      setTasks((prev) => {
        const updated = [newTask, ...prev.filter((t) => t._id !== newTask._id)];
        writeUserTasks(targetUser, updated);
        return updated;
      });
      setShowForm(false);
    } catch (error) {
      console.error('Error creating task:', error);
    }
  };

  const handleUpdateTask = async (taskData) => {
    const targetUser = user;
    const targetKey = activeUserKey;
    const targetTaskId = editingTask?._id;
    if (!targetKey || !targetTaskId) return;
    try {
      let updatedTask = null;
      if (targetUser?.provider !== 'google') {
        try {
          const res = await taskAPI.update(targetTaskId, taskData);
          if (res?.data) {
            updatedTask = res.data;
          }
        } catch (err) {
          console.warn('API sync fallback:', err);
        }
      }
      if (activeUserKeyRef.current !== targetKey) return;
      setTasks((prev) => {
        const updated = prev.map((t) =>
          t._id === targetTaskId ? (updatedTask || { ...t, ...taskData }) : t
        );
        writeUserTasks(targetUser, updated);
        return updated;
      });
      setEditingTask(null);
      setShowForm(false);
    } catch (error) {
      console.error('Error updating task:', error);
    }
  };

  const handleStatusChange = async (taskId, newStatus) => {
    const targetUser = user;
    const targetKey = activeUserKey;
    if (!targetKey) return;
    try {
      let updatedTask = null;
      if (targetUser?.provider !== 'google') {
        try {
          const res = await taskAPI.update(taskId, { status: newStatus });
          if (res?.data) {
            updatedTask = res.data;
          }
        } catch (err) {
          console.warn('API sync fallback:', err);
        }
      }
      if (activeUserKeyRef.current !== targetKey) return;
      setTasks((prev) => {
        const updated = prev.map((t) =>
          t._id === taskId ? (updatedTask || { ...t, status: newStatus }) : t
        );
        writeUserTasks(targetUser, updated);
        return updated;
      });
    } catch (error) {
      console.error('Error updating status:', error);
    }
  };

  const handleDeleteTask = async (taskId) => {
    const targetUser = user;
    const targetKey = activeUserKey;
    if (!targetKey) return;
    if (window.confirm('Are you sure you want to delete this task?')) {
      try {
        if (targetUser?.provider !== 'google') {
          try {
            await taskAPI.delete(taskId);
          } catch (err) {
            console.warn('API sync fallback:', err);
          }
        }
        if (activeUserKeyRef.current !== targetKey) return;
        setTasks((prev) => {
          const updated = prev.filter((t) => t._id !== taskId);
          writeUserTasks(targetUser, updated);
          return updated;
        });
      } catch (error) {
        console.error('Error deleting task:', error);
      }
    }
  };

  const handleAddMultipleTasks = async (tasksArray) => {
    const targetUser = user;
    const targetKey = activeUserKey;
    if (!targetKey) return;
    try {
      const addedTasks = [];
      for (let i = 0; i < tasksArray.length; i++) {
        const t = tasksArray[i];
        let syncedTask = null;
        if (targetUser?.provider !== 'google') {
          try {
            const res = await taskAPI.create(t);
            if (res?.data) {
              syncedTask = res.data;
            }
          } catch {}
        }
        addedTasks.push(syncedTask || {
          _id: 'task-ai-' + Date.now() + '-' + i,
          ...t,
          createdAt: new Date().toISOString(),
        });
      }
      if (activeUserKeyRef.current !== targetKey) return;
      setTasks((prev) => {
        const updated = [...addedTasks, ...prev];
        writeUserTasks(targetUser, updated);
        return updated;
      });
    } catch (error) {
      console.error('Error importing tasks:', error);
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
      const matchTitle = task.title.toLowerCase().includes(q);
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

  // Extract all unique tags
  const allTags = Array.from(
    new Set(tasks.flatMap((t) => t.tags || []).filter(Boolean))
  );

  if (loading) {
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
          onNotificationClick={(t) => handleEditTask(t)}
          setCurrentTab={setCurrentTab}
        />

        {/* Workspace Body */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto space-y-6">
          {/* TAB 1: DASHBOARD OVERVIEW */}
          {currentTab === 'dashboard' && (
            <div className="space-y-6">
              {/* Greeting & Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                    Good day, {user?.displayName || user?.name || 'User'} 👋
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-500 mt-1">
                    Here is an overview of your productivity metrics and active milestones.
                  </p>
                </div>
                <div className="flex items-center space-x-2">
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

                {tasks.length === 0 ? (
                  <div className="bg-white rounded-2xl p-12 text-center border border-slate-200 space-y-3">
                    <span className="text-3xl block">🚀</span>
                    <h4 className="text-base font-bold text-slate-800">No tasks in your workspace yet</h4>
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
                        onStatusChange={handleStatusChange}
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: MY TASKS */}
          {currentTab === 'tasks' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-extrabold text-slate-900">
                    My Tasks
                  </h1>
                  <p className="text-xs text-slate-400">
                    Filter, search, and manage all assigned tasks across projects.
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
                      <option value="General">General</option>
                      <option value="Website Redesign">Website Redesign</option>
                      <option value="Mobile App">Mobile App</option>
                      <option value="API Platform">API Platform</option>
                      <option value="Marketing Q3">Marketing Q3</option>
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
                      onStatusChange={handleStatusChange}
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: PROJECTS */}
          {currentTab === 'projects' && (
            <ProjectsView
              tasks={tasks}
              onSelectProject={(proj) => {
                setSelectedProject(proj);
                setCurrentTab('tasks');
              }}
              onNewTaskWithProject={(proj) => openNewTaskModal('Pending', '', proj)}
            />
          )}

          {/* TAB 4: KANBAN BOARD */}
          {currentTab === 'kanban' && (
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
              />
            </div>
          )}

          {/* TAB 5: CALENDAR */}
          {currentTab === 'calendar' && (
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
          {currentTab === 'analytics' && (
            <div className="space-y-4">
              <div>
                <h1 className="text-2xl font-extrabold text-slate-900">
                  Productivity Analytics
                </h1>
                <p className="text-xs text-slate-400">
                  Comprehensive velocity statistics, completion ratios, and workload distributions.
                </p>
              </div>

              <AnalyticsView tasks={tasks} />
            </div>
          )}

          {/* TAB 7: AI ASSISTANT */}
          {currentTab === 'ai' && (
            <AIAssistant
              onAddMultipleTasks={handleAddMultipleTasks}
              onAddTask={handleCreateTask}
            />
          )}

          {/* TAB 8: PROFILE / SETTINGS */}
          {currentTab === 'profile' && (
            <div className="max-w-2xl mx-auto space-y-6">
              <div>
                <h1 className="text-2xl font-extrabold text-slate-900">
                  User Profile & Workspace Settings
                </h1>
                <p className="text-xs text-slate-400">
                  Manage your personal account settings and workspace preferences.
                </p>
              </div>

              <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-6">
                <div className="flex items-center space-x-4">
                  <div className="w-16 h-16 rounded-full bg-gradient-to-tr from-[#E44332] via-[#DC2626] to-amber-500 flex items-center justify-center text-white font-extrabold text-2xl shadow-lg overflow-hidden shrink-0">
                    {(user?.photoURL || user?.avatar) && !avatarError ? (
                      <img
                        src={user?.photoURL || user?.avatar}
                        alt={user?.displayName || user?.name || 'User'}
                        referrerPolicy="no-referrer"
                        onError={() => setAvatarError(true)}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      (user?.displayName || user?.name || 'U').charAt(0).toUpperCase()
                    )}
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-slate-900">
                      {user?.displayName || user?.name || 'User'}
                    </h3>
                    <p className="text-xs text-slate-400">{user?.email || ''}</p>
                    <div className="flex flex-wrap items-center gap-2 mt-1">
                      <span className="inline-block text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-red-100 text-[#E44332]">
                        Productivity Score: 88%
                      </span>
                      {user?.provider === 'google' && (
                        <span className="inline-block text-[10px] font-semibold px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                          Google Account
                        </span>
                      )}
                    </div>
                    {user?.uid && (
                      <p className="text-[11px] text-slate-400 mt-1 font-mono">
                        UID: {user.uid}
                      </p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-4 pt-4 border-t border-slate-100 text-center">
                  <div className="p-3 bg-slate-50 rounded-xl">
                    <span className="text-xs text-slate-400">Tasks Completed</span>
                    <div className="text-xl font-bold text-slate-800 mt-1">{stats.completed}</div>
                  </div>
                  <div className="p-3 bg-slate-50 rounded-xl">
                    <span className="text-xs text-slate-400">Active Tasks</span>
                    <div className="text-xl font-bold text-[#E44332] mt-1">{stats.inProgress + stats.pending}</div>
                  </div>
                  <div className="p-3 bg-slate-50 rounded-xl">
                    <span className="text-xs text-slate-400">Projects</span>
                    <div className="text-xl font-bold text-amber-600 mt-1">4</div>
                  </div>
                </div>


                <div className="space-y-3 pt-4 border-t border-slate-100">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-sm font-bold text-rose-600 block">Sign Out</span>
                      <span className="text-xs text-slate-400">Log out of your current session on this device</span>
                    </div>
                    <button
                      onClick={logout}
                      className="px-4 py-2 rounded-xl bg-rose-50 text-rose-600 hover:bg-rose-100 text-xs font-bold border border-rose-200 transition"
                    >
                      Logout
                    </button>
                  </div>
                </div>
              </div>
            </div>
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
            />
          </div>
        </div>
      )}
    </div>
  );
};

export default Dashboard;

import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { taskAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import TaskForm from '../components/TaskForm';

const TaskDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [task, setTask] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);

  const getStorageKey = () => {
    const userIdentifier = user?.id || user?._id || user?.email || 'guest';
    return `taskflow_tasks_${userIdentifier}`;
  };

  const fetchTaskDetails = async () => {
    try {
      setLoading(true);
      try {
        const res = await taskAPI.getById(id);
        if (res?.data) {
          setTask(res.data);
          setLoading(false);
          return;
        }
      } catch (e) {}

      // Local storage fallback for the logged-in user
      const stored = localStorage.getItem(getStorageKey());
      if (stored) {
        const list = JSON.parse(stored);
        const found = list.find((t) => t._id === id || String(t._id) === String(id));
        if (found) {
          setTask(found);
          setLoading(false);
          return;
        }
      }

      setTask(null);
    } catch (err) {
      console.error('Error fetching task details:', err);
      setTask(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTaskDetails();
  }, [id, user?.id, user?._id, user?.email]);

  const handleUpdate = async (formData) => {
    try {
      let updatedTask = null;
      try {
        const res = await taskAPI.update(id, formData);
        if (res?.data) updatedTask = res.data;
      } catch {}

      const updated = updatedTask || { ...task, ...formData, updatedAt: new Date().toISOString() };
      setTask(updated);
      const storageKey = getStorageKey();
      const stored = localStorage.getItem(storageKey);
      if (stored) {
        const list = JSON.parse(stored);
        const nextList = list.map((t) => (t._id === id ? updated : t));
        localStorage.setItem(storageKey, JSON.stringify(nextList));
      }
      setIsEditing(false);
    } catch (err) {
      console.error('Error updating task:', err);
    }
  };

  const handleStatusChange = async (newStatus) => {
    try {
      let updatedTask = null;
      try {
        const res = await taskAPI.update(id, { status: newStatus });
        if (res?.data) updatedTask = res.data;
      } catch {}

      const updated = updatedTask || { ...task, status: newStatus, updatedAt: new Date().toISOString() };
      setTask(updated);
      const storageKey = getStorageKey();
      const stored = localStorage.getItem(storageKey);
      if (stored) {
        const list = JSON.parse(stored);
        const nextList = list.map((t) => (t._id === id ? updated : t));
        localStorage.setItem(storageKey, JSON.stringify(nextList));
      }
    } catch (err) {
      console.error('Error updating status:', err);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm('Are you sure you want to permanently delete this task?')) return;
    try {
      try {
        await taskAPI.delete(id);
      } catch (err) {
        console.warn('API sync fallback:', err);
      }
      const storageKey = getStorageKey();
      const stored = localStorage.getItem(storageKey);
      if (stored) {
        const list = JSON.parse(stored);
        const nextList = list.filter((t) => t._id !== id);
        localStorage.setItem(storageKey, JSON.stringify(nextList));
      }
      navigate('/dashboard');
    } catch (err) {
      console.error('Error deleting task:', err);
    }
  };

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    try {
      setSubmittingComment(true);
      const author = user?.name || (user?.email ? user.email.split('@')[0] : 'User');
      let updatedTask = null;
      try {
        const res = await taskAPI.addComment(id, { text: commentText.trim(), user: author });
        if (res?.data) updatedTask = res.data;
      } catch {}

      if (updatedTask) {
        setTask(updatedTask);
      } else {
        const newComment = {
          user: author,
          text: commentText.trim(),
          createdAt: new Date().toISOString()
        };
        const updated = {
          ...task,
          comments: [...(task?.comments || []), newComment],
          activities: [
            ...(task?.activities || []),
            { text: `${author} commented: "${commentText.trim().substring(0, 30)}${commentText.trim().length > 30 ? '...' : ''}"`, createdAt: new Date().toISOString() }
          ]
        };
        setTask(updated);
        const storageKey = getStorageKey();
        const stored = localStorage.getItem(storageKey);
        if (stored) {
          const list = JSON.parse(stored);
          const nextList = list.map((t) => (t._id === id ? updated : t));
          localStorage.setItem(storageKey, JSON.stringify(nextList));
        }
      }
      setCommentText('');
    } catch (err) {
      console.error('Error posting comment:', err);
    } finally {
      setSubmittingComment(false);
    }
  };

  const getPriorityStyle = (priority) => {
    switch (priority) {
      case 'High':
        return 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20';
      case 'Medium':
        return 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20';
      case 'Low':
        return 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20';
      default:
        return 'bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/20';
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FFFDF9] dark:bg-slate-950 flex items-center justify-center">
        <div className="flex items-center space-x-3 text-slate-500 dark:text-slate-400 font-semibold text-sm">
          <span className="w-5 h-5 border-2 border-[#E44332] border-t-transparent rounded-full animate-spin" />
          <span>Loading task details...</span>
        </div>
      </div>
    );
  }

  if (!task) {
    return (
      <div className="min-h-screen bg-[#FFFDF9] dark:bg-slate-950 flex items-center justify-center p-4">
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-8 max-w-md w-full text-center border border-stone-200 dark:border-slate-800 space-y-4">
          <span className="text-3xl block">🔍</span>
          <h3 className="text-lg font-bold text-slate-800 dark:text-slate-100">Task Not Found</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            This task may have been removed or deleted from the workspace.
          </p>
          <Link
            to="/dashboard"
            className="inline-block px-4 py-2 bg-[#E44332] text-white rounded-xl text-xs font-bold shadow"
          >
            ← Return to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FFFDF9] dark:bg-slate-950 text-slate-900 dark:text-slate-100 py-8 px-4 sm:px-6 lg:px-8 transition-colors duration-200">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Navigation & Actions Top Bar */}
        <div className="flex items-center justify-between">
          <Link
            to="/dashboard"
            className="inline-flex items-center space-x-2 text-xs font-bold text-slate-600 dark:text-slate-400 hover:text-[#E44332] dark:hover:text-[#F87171] transition"
          >
            <span>←</span>
            <span>Back to Workspace</span>
          </Link>

          <div className="flex items-center space-x-2">
            <button
              onClick={() => setIsEditing(!isEditing)}
              className="px-3.5 py-1.5 bg-[#FFF0ED] dark:bg-[#42100C]/50 hover:bg-[#FFE1DF] text-[#E44332] dark:text-[#F87171] border border-[#E44332]/30 rounded-xl text-xs font-bold transition"
            >
              {isEditing ? 'Cancel Edit' : '✏️ Edit Task'}
            </button>
            <button
              onClick={handleDelete}
              className="px-3.5 py-1.5 bg-rose-50 dark:bg-rose-950/50 hover:bg-rose-100 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800 rounded-xl text-xs font-bold transition"
            >
              🗑️ Delete
            </button>
          </div>
        </div>

        {/* Edit Modal or Details Content */}
        {isEditing ? (
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-stone-200 dark:border-slate-800 p-6 sm:p-8">
            <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-6">
              Edit Task Details
            </h2>
            <TaskForm
              onSubmit={handleUpdate}
              initialData={task}
              onCancel={() => setIsEditing(false)}
            />
          </div>
        ) : (
          <div className="space-y-6">
            {/* Main Task Header Card */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-stone-200 dark:border-slate-800 p-6 sm:p-8 space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1 max-w-2xl">
                  <div className="flex items-center space-x-2">
                    <span className="text-xs font-bold text-slate-500 dark:text-slate-400 bg-stone-100 dark:bg-slate-800 px-2.5 py-1 rounded-lg">
                      📁 {task.project || 'General'}
                    </span>
                    <span className={`text-xs font-bold px-2.5 py-1 rounded-full border ${getPriorityStyle(task.priority)}`}>
                      {task.priority} Priority
                    </span>
                  </div>

                  <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight pt-2">
                    {task.title}
                  </h1>
                </div>

                {/* Quick Status Buttons */}
                <div className="flex items-center space-x-1.5 bg-stone-100 dark:bg-slate-800/80 p-1.5 rounded-xl self-start">
                  {['Pending', 'In Progress', 'Completed'].map((st) => {
                    const isActive = task.status === st;
                    return (
                      <button
                        key={st}
                        onClick={() => handleStatusChange(st)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                          isActive
                            ? st === 'Completed'
                              ? 'bg-emerald-600 text-white shadow-sm'
                              : st === 'In Progress'
                              ? 'bg-[#E44332] text-white shadow-sm'
                              : 'bg-amber-600 text-white shadow-sm'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        {st}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Description */}
              {task.description && (
                <div className="pt-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                    Description & Specifications
                  </h3>
                  <div className="p-4 rounded-xl bg-stone-50 dark:bg-slate-800/40 text-sm text-slate-700 dark:text-slate-300 whitespace-pre-wrap leading-relaxed border border-stone-100 dark:border-slate-800">
                    {task.description}
                  </div>
                </div>
              )}

              {/* Metadata Grid (Due Date, Estimated Time, Tags, Timestamps) */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-stone-100 dark:border-slate-800">
                <div>
                  <span className="text-[11px] font-bold text-slate-400 block uppercase">Due Date</span>
                  <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 mt-0.5 block">
                    {task.dueDate ? new Date(task.dueDate).toLocaleDateString() : 'No deadline'}
                  </span>
                </div>

                <div>
                  <span className="text-[11px] font-bold text-slate-400 block uppercase">Estimated Time</span>
                  <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 mt-0.5 block">
                    {task.estimatedTime || 'Not specified'}
                  </span>
                </div>

                <div>
                  <span className="text-[11px] font-bold text-slate-400 block uppercase">Created At</span>
                  <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 mt-0.5 block">
                    {new Date(task.createdAt).toLocaleDateString()}
                  </span>
                </div>

                <div>
                  <span className="text-[11px] font-bold text-slate-400 block uppercase">Last Updated</span>
                  <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 mt-0.5 block">
                    {new Date(task.updatedAt).toLocaleDateString()}
                  </span>
                </div>
              </div>

              {/* Tags */}
              {task.tags && task.tags.length > 0 && (
                <div className="pt-2">
                  <span className="text-[11px] font-bold text-slate-400 block uppercase mb-1.5">Tags</span>
                  <div className="flex flex-wrap gap-1.5">
                    {task.tags.map((tag, idx) => (
                      <span key={idx} className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-[#FFF0ED] dark:bg-[#42100C]/60 text-[#E44332] dark:text-[#F87171] border border-[#E44332]/30">
                        {tag.startsWith('#') ? tag : `#${tag}`}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Comments & Activity Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* 1. Comments Section */}
              <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-stone-200 dark:border-slate-800 p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-bold text-slate-800 dark:text-slate-100 flex items-center space-x-2">
                    <span>💬</span>
                    <span>Task Discussion</span>
                  </h3>
                  <span className="text-xs text-slate-400">
                    {task.comments?.length || 0} comment{task.comments?.length !== 1 ? 's' : ''}
                  </span>
                </div>

                {/* Comment Input */}
                <form onSubmit={handleAddComment} className="space-y-2">
                  <textarea
                    placeholder="Write a comment or status update..."
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    rows="2"
                    className="w-full px-3 py-2 text-xs bg-stone-50 dark:bg-slate-800 border border-stone-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#E44332] resize-none"
                  />
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={submittingComment || !commentText.trim()}
                      className="px-4 py-1.5 bg-[#E44332] hover:bg-[#D33E31] disabled:opacity-50 text-white text-xs font-bold rounded-lg transition"
                    >
                      {submittingComment ? 'Posting...' : 'Post Comment'}
                    </button>
                  </div>
                </form>

                {/* Comments List */}
                <div className="space-y-3 pt-2 max-h-72 overflow-y-auto divide-y divide-stone-100 dark:divide-slate-800/60">
                  {(!task.comments || task.comments.length === 0) ? (
                    <div className="text-center py-6 text-slate-400 text-xs">
                      No comments yet. Start the conversation!
                    </div>
                  ) : (
                    task.comments.map((c, idx) => (
                      <div key={idx} className="pt-3 first:pt-0 space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                            {c.user || (user?.name || 'User')}
                          </span>
                          <span className="text-[10px] text-slate-400">
                            {new Date(c.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                          {c.text}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* 2. Activity Timeline */}
              <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-stone-200 dark:border-slate-800 p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-bold text-slate-800 dark:text-slate-100 flex items-center space-x-2">
                    <span>⏱</span>
                    <span>Activity History</span>
                  </h3>
                  <span className="text-xs text-slate-400">Audit trail</span>
                </div>

                <div className="space-y-3 max-h-80 overflow-y-auto pl-2">
                  {(!task.activities || task.activities.length === 0) ? (
                    <div className="text-center py-6 text-slate-400 text-xs">
                      No activity recorded yet.
                    </div>
                  ) : (
                    task.activities.map((act, idx) => (
                      <div key={idx} className="relative pl-4 border-l-2 border-stone-200 dark:border-slate-700 py-1 space-y-0.5">
                        <span className="absolute -left-[5px] top-2 w-2 h-2 rounded-full bg-[#E44332]" />
                        <p className="text-xs text-slate-700 dark:text-slate-300 font-medium">
                          {act.text}
                        </p>
                        <span className="text-[10px] text-slate-400 block">
                          {new Date(act.createdAt).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default TaskDetails;

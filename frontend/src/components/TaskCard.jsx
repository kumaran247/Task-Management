import { Link } from 'react-router-dom';

const TaskCard = ({ task, onEdit, onDelete, onStatusChange }) => {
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

  const getStatusBadge = (status) => {
    switch (status) {
      case 'Completed':
        return { bg: 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800/60', icon: '✅' };
      case 'In Progress':
        return { bg: 'bg-[#FFF0ED] dark:bg-[#42100C]/40 text-[#E44332] dark:text-[#F87171] border-[#E44332]/30', icon: '⚡' };
      case 'Pending':
        return { bg: 'bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 border-amber-200 dark:border-amber-800/60', icon: '⏳' };
      default:
        return { bg: 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700', icon: '📁' };
    }
  };

  const isOverdue = () => {
    if (!task.dueDate || task.status === 'Completed') return false;
    const today = new Date().toISOString().split('T')[0];
    return new Date(task.dueDate) < new Date(today);
  };

  const statusBadge = getStatusBadge(task.status);
  const overdue = isOverdue();

  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-stone-200/90 dark:border-slate-800/90 shadow-sm hover:shadow-md hover:border-stone-300 dark:hover:border-slate-700 transition flex flex-col justify-between group space-y-4">
      {/* Top Badges */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 bg-stone-100 dark:bg-slate-800 px-2.5 py-1 rounded-lg truncate max-w-[150px]">
            📁 {task.project || 'General'}
          </span>

          <div className="flex items-center space-x-1.5">
            {overdue && (
              <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-rose-500 text-white animate-pulse">
                OVERDUE
              </span>
            )}
            <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${getPriorityStyle(task.priority)}`}>
              {task.priority}
            </span>
          </div>
        </div>

        {/* Title & Description */}
        <Link
          to={`/tasks/${task._id}`}
          className="block group-hover:text-[#E44332] dark:group-hover:text-[#F87171] transition"
        >
          <h3 className="text-base font-bold text-slate-800 dark:text-slate-100 line-clamp-2 leading-snug">
            {task.title}
          </h3>
        </Link>

        {task.description && (
          <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 leading-relaxed">
            {task.description}
          </p>
        )}

        {/* Tags */}
        {task.tags && task.tags.length > 0 && (
          <div className="flex flex-wrap gap-1 pt-1">
            {task.tags.map((tag, idx) => (
              <span
                key={idx}
                className="text-[10px] bg-stone-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 px-2 py-0.5 rounded-md font-medium"
              >
                {tag.startsWith('#') ? tag : `#${tag}`}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Footer Info & Actions */}
      <div className="space-y-3 pt-3 border-t border-stone-100 dark:border-slate-800/80">
        <div className="flex items-center justify-between text-xs">
          <div className="flex items-center space-x-2">
            <span className={`inline-flex items-center space-x-1 px-2 py-0.5 rounded-md text-[11px] font-bold border ${statusBadge.bg}`}>
              <span>{statusBadge.icon}</span>
              <span>{task.status}</span>
            </span>

            {task.comments && task.comments.length > 0 && (
              <span className="text-[11px] text-slate-400 font-medium">
                💬 {task.comments.length}
              </span>
            )}
          </div>

          {task.dueDate && (
            <span className={`text-[11px] font-medium flex items-center space-x-1 ${
              overdue ? 'text-rose-600 dark:text-rose-400 font-bold' : 'text-slate-400'
            }`}>
              <span>📅</span>
              <span>{new Date(task.dueDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span>
            </span>
          )}
        </div>

        {/* Action Buttons */}
        <div className="grid grid-cols-3 gap-2">
          <Link
            to={`/tasks/${task._id}`}
            className="text-center py-1.5 px-2 bg-stone-100 dark:bg-slate-800 hover:bg-stone-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-semibold transition"
          >
            View
          </Link>
          <button
            onClick={() => onEdit(task)}
            className="py-1.5 px-2 bg-[#FFF0ED] dark:bg-[#42100C]/50 hover:bg-[#FFE1DF] dark:hover:bg-[#42100C]/70 text-[#E44332] dark:text-[#F87171] border border-[#E44332]/30 rounded-xl text-xs font-semibold transition"
          >
            Edit
          </button>
          <button
            onClick={() => onDelete(task._id)}
            className="py-1.5 px-2 bg-rose-50 dark:bg-rose-950/50 hover:bg-rose-100 dark:hover:bg-rose-900/50 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800/60 rounded-xl text-xs font-semibold transition"
          >
            Delete
          </button>
        </div>
      </div>
    </div>
  );
};

export default TaskCard;

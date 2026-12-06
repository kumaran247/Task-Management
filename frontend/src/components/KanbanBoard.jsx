import { useState } from 'react';

const KanbanBoard = ({ tasks, onEdit, onDelete, onStatusChange, onNewTaskWithStatus, onViewDetails, canDelete = true, showComments = true }) => {
  const [draggedTaskId, setDraggedTaskId] = useState(null);
  const [dragOverColumn, setDragOverColumn] = useState(null);

  const columns = [
    { id: 'Pending', label: 'To Do', icon: '📝', color: 'border-amber-500/30 bg-amber-500/5', badge: 'bg-amber-500/10 text-amber-600' },
    { id: 'In Progress', label: 'In Progress', icon: '⚡', color: 'border-[#E44332]/30 bg-[#E44332]/5', badge: 'bg-[#FFF0ED] text-[#E44332]' },
    { id: 'Completed', label: 'Completed', icon: '✅', color: 'border-emerald-500/30 bg-emerald-500/5', badge: 'bg-emerald-500/10 text-emerald-600' },
  ];

  const handleDragStart = (e, taskId) => {
    setDraggedTaskId(taskId);
    e.dataTransfer.setData('text/plain', taskId);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragEnd = () => {
    setDraggedTaskId(null);
    setDragOverColumn(null);
  };

  const handleDragOver = (e, colId) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverColumn !== colId) {
      setDragOverColumn(colId);
    }
  };

  const handleDragLeave = (colId) => {
    if (dragOverColumn === colId) {
      setDragOverColumn(null);
    }
  };

  const handleDrop = (e, targetStatus) => {
    e.preventDefault();
    const taskId = e.dataTransfer.getData('text/plain') || draggedTaskId;
    if (taskId && targetStatus) {
      onStatusChange(taskId, targetStatus);
    }
    setDraggedTaskId(null);
    setDragOverColumn(null);
  };

  const getPriorityStyle = (priority) => {
    switch (priority) {
      case 'High':
        return 'bg-rose-500/10 text-rose-600 border-rose-500/20';
      case 'Medium':
        return 'bg-amber-500/10 text-amber-600 border-amber-500/20';
      case 'Low':
        return 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20';
      default:
        return 'bg-slate-500/10 text-slate-600 border-slate-500/20';
    }
  };

  const isOverdue = (dueDate, status) => {
    if (!dueDate || status === 'Completed') return false;
    const today = new Date().toISOString().split('T')[0];
    return new Date(dueDate) < new Date(today);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {columns.map((col) => {
        const colTasks = tasks.filter((t) => t.status === col.id);
        const isColumnActive = dragOverColumn === col.id;

        return (
          <div
            key={col.id}
            onDragOver={(e) => handleDragOver(e, col.id)}
            onDragLeave={() => handleDragLeave(col.id)}
            onDrop={(e) => handleDrop(e, col.id)}
            className={`flex flex-col rounded-2xl border transition-all duration-200 ${
              isColumnActive
                ? 'border-[#E44332] ring-2 ring-[#E44332]/30 bg-[#FFF0ED]/30'
                : 'border-stone-200/80 bg-stone-100/60'
            }`}
          >
            {/* Column Header */}
            <div className="p-4 border-b border-stone-200/80 flex items-center justify-between">
              <div className="flex items-center space-x-2.5">
                <span className="text-lg">{col.icon}</span>
                <h3 className="font-bold text-sm text-slate-800">
                  {col.label}
                </h3>
                <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${col.badge}`}>
                  {colTasks.length}
                </span>
              </div>

              <button
                onClick={() => onNewTaskWithStatus(col.id)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-white transition"
                title={`Add task to ${col.label}`}
              >
                +
              </button>
            </div>

            {/* Tasks Container */}
            <div className="p-3 flex-1 space-y-3 min-h-[450px]">
              {colTasks.length === 0 ? (
                <div className="h-44 border-2 border-dashed border-stone-200 rounded-xl flex flex-col items-center justify-center text-slate-400 text-xs p-4 text-center">
                  <span>Drop tasks here</span>
                  <button
                    onClick={() => onNewTaskWithStatus(col.id)}
                    className="mt-2 text-[#E44332] hover:underline font-semibold"
                  >
                    + Add first task
                  </button>
                </div>
              ) : (
                colTasks.map((task) => {
                  const overdue = isOverdue(task.dueDate, task.status);

                  return (
                    <div
                      key={task._id}
                      draggable
                      onDragStart={(e) => handleDragStart(e, task._id)}
                      onDragEnd={handleDragEnd}
                      className={`group bg-white rounded-xl p-4 shadow-sm border border-stone-200/80 hover:shadow-md hover:border-[#E44332]/50 transition cursor-grab active:cursor-grabbing ${
                        draggedTaskId === task._id ? 'opacity-40 scale-95' : ''
                      }`}
                    >
                      {/* Top Badges */}
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-[11px] font-semibold text-slate-500 bg-stone-100 px-2 py-0.5 rounded-md truncate max-w-[140px]">
                          📁 {task.project || 'General'}
                        </span>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${getPriorityStyle(task.priority)}`}>
                          {task.priority}
                        </span>
                      </div>

                      {/* Title & Description */}
                      <h4
                        onClick={() => onViewDetails && onViewDetails(task._id)}
                        className="text-sm font-bold text-slate-800 hover:text-[#E44332] transition cursor-pointer mb-1 line-clamp-2"
                      >
                        {task.title}
                      </h4>

                      {task.description && (
                        <p className="text-xs text-slate-500 line-clamp-2 mb-3">
                          {task.description}
                        </p>
                      )}

                      {/* Tags */}
                      {task.tags && task.tags.length > 0 && (
                        <div className="flex flex-wrap gap-1 mb-3">
                          {task.tags.map((tag, idx) => (
                            <span
                              key={idx}
                              className="text-[10px] bg-stone-100 text-slate-600 px-1.5 py-0.5 rounded font-medium"
                            >
                              {tag.startsWith('#') ? tag : `#${tag}`}
                            </span>
                          ))}
                        </div>
                      )}

                      {/* Bottom Metadata & Actions */}
                      <div className="pt-2 border-t border-stone-100 flex items-center justify-between text-xs">
                        <div className="flex items-center space-x-2">
                          {task.dueDate && (
                            <span className={`text-[11px] flex items-center space-x-1 ${
                              overdue ? 'text-rose-600 font-bold' : 'text-slate-500'
                            }`}>
                              <span>{overdue ? '⚠️' : '📅'}</span>
                              <span>{new Date(task.dueDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span>
                            </span>
                          )}

                          {showComments && task.comments && task.comments.length > 0 && (
                            <span className="text-[11px] text-slate-400 flex items-center space-x-0.5">
                              <span>💬</span>
                              <span>{task.comments.length}</span>
                            </span>
                          )}
                        </div>

                        <div className="flex items-center space-x-1 opacity-80 group-hover:opacity-100 transition">
                          <button
                            onClick={() => onEdit(task)}
                            className="p-1 text-slate-400 hover:text-[#E44332] rounded hover:bg-stone-100"
                            title="Edit"
                          >
                            ✏️
                          </button>
                          {canDelete && (
                            <button
                              onClick={() => onDelete(task._id)}
                              className="p-1 text-slate-400 hover:text-rose-600 rounded hover:bg-stone-100"
                              title="Delete"
                            >
                              🗑️
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Quick Add Button */}
            <div className="p-3 border-t border-stone-200/80">
              <button
                onClick={() => onNewTaskWithStatus(col.id)}
                className="w-full py-2 px-3 rounded-xl border border-dashed border-stone-300 text-xs font-semibold text-slate-600 hover:bg-white hover:border-[#E44332] hover:text-[#E44332] transition flex items-center justify-center space-x-1.5"
              >
                <span>+</span>
                <span>Add Task</span>
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
};

export default KanbanBoard;

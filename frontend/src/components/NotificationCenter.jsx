const NotificationCenter = ({ tasks, onClose, onTaskClick }) => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const notifications = [];

  tasks.forEach((task) => {
    if (!task.dueDate || task.status === 'Completed') return;

    const dueDate = new Date(task.dueDate);
    dueDate.setHours(0, 0, 0, 0);

    const diffTime = dueDate.getTime() - today.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays < 0) {
      notifications.push({
        id: `overdue-${task._id}`,
        type: 'danger',
        icon: '⚠️',
        title: 'Task Overdue',
        message: `"${task.title}" was due ${Math.abs(diffDays)} day${Math.abs(diffDays) > 1 ? 's' : ''} ago!`,
        task,
        time: 'Action required'
      });
    } else if (diffDays === 0) {
      notifications.push({
        id: `today-${task._id}`,
        type: 'warning',
        icon: '⏰',
        title: 'Due Today',
        message: `"${task.title}" is due today. Make sure to complete it!`,
        task,
        time: 'Due today'
      });
    } else if (diffDays === 1) {
      notifications.push({
        id: `tomorrow-${task._id}`,
        type: 'info',
        icon: '📅',
        title: 'Due Tomorrow',
        message: `"${task.title}" is scheduled for tomorrow.`,
        task,
        time: 'Upcoming'
      });
    }
  });

  const completedCount = tasks.filter((t) => t.status === 'Completed').length;
  if (completedCount > 0) {
    notifications.push({
      id: 'completion-milestone',
      type: 'success',
      icon: '🎉',
      title: 'Milestone Progress',
      message: `Great job! You have completed ${completedCount} task${completedCount > 1 ? 's' : ''} in your workspace.`,
      time: 'Just now'
    });
  }

  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
      <div className="px-4 py-3.5 border-b border-stone-200 dark:border-slate-800 flex items-center justify-between bg-[#FFFDF9]/50 dark:bg-slate-800/40">
        <div className="flex items-center space-x-2">
          <span className="text-base">🔔</span>
          <span className="font-bold text-sm text-slate-800 dark:text-slate-100">Notifications</span>
          <span className="text-xs bg-[#FFF0ED] dark:bg-[#42100C]/60 text-[#E44332] dark:text-[#F87171] border border-[#E44332]/30 font-bold px-2 py-0.5 rounded-full">
            {notifications.length}
          </span>
        </div>
        <button
          onClick={onClose}
          className="text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-lg"
        >
          ✕
        </button>
      </div>

      <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/60">
        {notifications.length === 0 ? (
          <div className="p-8 text-center text-slate-400 dark:text-slate-500 text-xs">
            <span className="text-2xl block mb-1">✨</span>
            All caught up! No pending alerts or overdue tasks.
          </div>
        ) : (
          notifications.map((notif) => (
            <div
              key={notif.id}
              onClick={() => notif.task && onTaskClick(notif.task)}
              className={`p-3.5 flex items-start space-x-3 transition cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50 ${
                notif.type === 'danger'
                  ? 'bg-rose-50/40 dark:bg-rose-950/20'
                  : notif.type === 'warning'
                  ? 'bg-amber-50/40 dark:bg-amber-950/20'
                  : ''
              }`}
            >
              <div className="text-xl mt-0.5">{notif.icon}</div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                    {notif.title}
                  </span>
                  <span className="text-[10px] text-slate-400 font-medium">
                    {notif.time}
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 leading-relaxed">
                  {notif.message}
                </p>
              </div>
            </div>
          ))
        )}
      </div>

      <div className="px-4 py-2 bg-slate-50 dark:bg-slate-800/40 border-t border-slate-200 dark:border-slate-800 text-center">
        <span className="text-[11px] text-slate-400 font-medium">
          TaskFlow Automated Notification Engine
        </span>
      </div>
    </div>
  );
};

export default NotificationCenter;

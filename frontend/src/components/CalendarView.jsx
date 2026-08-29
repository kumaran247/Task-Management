import { useState } from 'react';

const CalendarView = ({ tasks, onEdit, onViewDetails, onNewTaskWithDate }) => {
  const [currentDate, setCurrentDate] = useState(new Date());

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  const daysOfWeek = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  const firstDayOfMonth = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const prevMonth = () => {
    setCurrentDate(new Date(year, month - 1, 1));
  };

  const nextMonth = () => {
    setCurrentDate(new Date(year, month + 1, 1));
  };

  const goToToday = () => {
    setCurrentDate(new Date());
  };

  const today = new Date();
  const isCurrentMonth = today.getFullYear() === year && today.getMonth() === month;

  // Group tasks by date string YYYY-MM-DD
  const tasksByDate = {};
  tasks.forEach((task) => {
    if (task.dueDate) {
      const dateStr = new Date(task.dueDate).toISOString().split('T')[0];
      if (!tasksByDate[dateStr]) tasksByDate[dateStr] = [];
      tasksByDate[dateStr].push(task);
    }
  });

  const getDayDateString = (day) => {
    const m = String(month + 1).padStart(2, '0');
    const d = String(day).padStart(2, '0');
    return `${year}-${m}-${d}`;
  };

  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-stone-200 dark:border-slate-800 overflow-hidden">
      {/* Calendar Header */}
      <div className="p-6 border-b border-stone-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center space-x-3">
          <h2 className="text-2xl font-extrabold text-slate-800 dark:text-slate-100">
            {monthNames[month]} {year}
          </h2>
          <button
            onClick={goToToday}
            className="px-3 py-1 bg-[#FFF0ED] dark:bg-[#42100C]/40 text-[#E44332] dark:text-[#F87171] text-xs font-bold rounded-lg border border-[#E44332]/30 hover:bg-[#FFE1DF] transition"
          >
            Today
          </button>
        </div>

        <div className="flex items-center space-x-2">
          <button
            onClick={prevMonth}
            className="p-2 rounded-xl border border-stone-200 dark:border-slate-700 hover:bg-stone-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition"
            title="Previous Month"
          >
            ◀
          </button>
          <button
            onClick={nextMonth}
            className="p-2 rounded-xl border border-stone-200 dark:border-slate-700 hover:bg-stone-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition"
            title="Next Month"
          >
            ▶
          </button>
        </div>
      </div>

      {/* Weekday headers */}
      <div className="grid grid-cols-7 border-b border-stone-200 dark:border-slate-800 bg-stone-50 dark:bg-slate-800/40 text-center">
        {daysOfWeek.map((day) => (
          <div key={day} className="py-2.5 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {day}
          </div>
        ))}
      </div>

      {/* Days Grid */}
      <div className="grid grid-cols-7 auto-rows-fr divide-x divide-y divide-stone-100 dark:divide-slate-800/60 border-b border-stone-200 dark:border-slate-800">
        {/* Empty cells before month start */}
        {Array.from({ length: firstDayOfMonth }).map((_, index) => (
          <div key={`empty-${index}`} className="min-h-[100px] p-2 bg-stone-50/40 dark:bg-slate-900/30" />
        ))}

        {/* Month days */}
        {Array.from({ length: daysInMonth }).map((_, index) => {
          const dayNumber = index + 1;
          const dateStr = getDayDateString(dayNumber);
          const dayTasks = tasksByDate[dateStr] || [];
          const isToday = isCurrentMonth && today.getDate() === dayNumber;

          return (
            <div
              key={dayNumber}
              className={`min-h-[110px] p-2 flex flex-col transition group relative hover:bg-stone-50/80 dark:hover:bg-slate-800/30 ${
                isToday ? 'bg-[#FFF0ED]/40 dark:bg-[#42100C]/20' : ''
              }`}
            >
              <div className="flex items-center justify-between mb-1.5">
                <span
                  className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                    isToday
                      ? 'bg-[#E44332] text-white shadow-sm'
                      : 'text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {dayNumber}
                </span>

                <button
                  onClick={() => onNewTaskWithDate(dateStr)}
                  className="opacity-0 group-hover:opacity-100 text-xs text-[#E44332] dark:text-[#F87171] hover:font-bold transition"
                  title="Add task on this date"
                >
                  +
                </button>
              </div>

              {/* Task list on day */}
              <div className="flex-1 space-y-1 overflow-hidden">
                {dayTasks.map((t) => {
                  const isCompleted = t.status === 'Completed';
                  const isHigh = t.priority === 'High';

                  return (
                    <div
                      key={t._id}
                      onClick={() => onViewDetails ? onViewDetails(t._id) : onEdit(t)}
                      className={`px-1.5 py-1 rounded-md text-[11px] font-medium truncate cursor-pointer transition flex items-center space-x-1 ${
                        isCompleted
                          ? 'bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 line-through opacity-70'
                          : isHigh
                          ? 'bg-rose-100 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 font-semibold'
                          : 'bg-[#FFF0ED] dark:bg-[#42100C]/50 text-[#E44332] dark:text-[#F87171]'
                      }`}
                      title={`${t.title} (${t.status})`}
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-current shrink-0" />
                      <span className="truncate">{t.title}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default CalendarView;

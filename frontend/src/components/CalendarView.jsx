import { useState } from 'react';

const getTaskDateKey = (dueDate) => {
  if (!dueDate) return null;

  if (typeof dueDate === 'string') {
    const trimmed = dueDate.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      return trimmed;
    }
    if (/^\d{4}-\d{2}-\d{2}T00:00:00(?:\.000)?Z$/i.test(trimmed)) {
      return trimmed.slice(0, 10);
    }
  }

  const parsed =
    typeof dueDate?.toDate === 'function' ? dueDate.toDate() : new Date(dueDate);
  if (Number.isNaN(parsed.getTime())) return null;

  const y = parsed.getFullYear();
  const m = String(parsed.getMonth() + 1).padStart(2, '0');
  const d = String(parsed.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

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

  const jumpToDateKey = (dateKey) => {
    if (!dateKey) return;
    const [y, m] = dateKey.split('-').map(Number);
    if (y && m) {
      setCurrentDate(new Date(y, m - 1, 1));
    }
  };

  const today = new Date();
  const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  const isCurrentMonth = today.getFullYear() === year && today.getMonth() === month;

  // Group tasks by local YYYY-MM-DD deadline key
  const tasksByDate = {};
  const tasksWithDeadlines = [];
  const tasksWithoutDeadlines = [];

  tasks.forEach((task) => {
    const dateKey = getTaskDateKey(task.dueDate);
    if (dateKey) {
      if (!tasksByDate[dateKey]) tasksByDate[dateKey] = [];
      tasksByDate[dateKey].push(task);
      tasksWithDeadlines.push({ ...task, _dateKey: dateKey });
    } else {
      tasksWithoutDeadlines.push(task);
    }
  });

  tasksWithDeadlines.sort((a, b) => a._dateKey.localeCompare(b._dateKey));

  const getDayDateString = (day) => {
    const m = String(month + 1).padStart(2, '0');
    const d = String(day).padStart(2, '0');
    return `${year}-${m}-${d}`;
  };

  const formatDeadlineLabel = (dateKey) => {
    const [y, m, d] = dateKey.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl shadow-sm border border-stone-200 overflow-hidden">
        {/* Calendar Header */}
        <div className="p-6 border-b border-stone-200 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center space-x-3">
            <h2 className="text-2xl font-extrabold text-slate-800">
              {monthNames[month]} {year}
            </h2>
            <button
              onClick={goToToday}
              className="px-3 py-1 bg-[#FFF0ED] text-[#E44332] text-xs font-bold rounded-lg border border-[#E44332]/30 hover:bg-[#FFE1DF] transition"
            >
              Today
            </button>
            <span className="text-xs font-semibold text-slate-500 bg-stone-100 px-2.5 py-1 rounded-lg">
              {tasksWithDeadlines.length} Deadline{tasksWithDeadlines.length !== 1 ? 's' : ''}
            </span>
          </div>

          <div className="flex items-center space-x-2">
            <button
              onClick={prevMonth}
              className="p-2 rounded-xl border border-stone-200 hover:bg-stone-100 text-slate-600 transition"
              title="Previous Month"
            >
              ◀
            </button>
            <button
              onClick={nextMonth}
              className="p-2 rounded-xl border border-stone-200 hover:bg-stone-100 text-slate-600 transition"
              title="Next Month"
            >
              ▶
            </button>
          </div>
        </div>

        {/* Weekday headers */}
        <div className="grid grid-cols-7 border-b border-stone-200 bg-stone-50 text-center">
          {daysOfWeek.map((day) => (
            <div key={day} className="py-2.5 text-xs font-bold uppercase tracking-wider text-slate-500">
              {day}
            </div>
          ))}
        </div>

        {/* Days Grid */}
        <div className="grid grid-cols-7 auto-rows-fr divide-x divide-y divide-stone-100 border-b border-stone-200">
          {/* Empty cells before month start */}
          {Array.from({ length: firstDayOfMonth }).map((_, index) => (
            <div key={`empty-${index}`} className="min-h-[100px] p-2 bg-stone-50/40" />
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
                className={`min-h-[110px] p-2 flex flex-col transition group relative hover:bg-stone-50/80 ${
                  isToday ? 'bg-[#FFF0ED]/40' : ''
                }`}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <span
                    className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                      isToday
                        ? 'bg-[#E44332] text-white shadow-sm'
                        : 'text-slate-700'
                    }`}
                  >
                    {dayNumber}
                  </span>

                  <button
                    onClick={() => onNewTaskWithDate(dateStr)}
                    className="opacity-0 group-hover:opacity-100 text-xs text-[#E44332] hover:font-bold transition"
                    title="Add task on this date"
                  >
                    +
                  </button>
                </div>

                {/* Task deadlines on day */}
                <div className="flex-1 space-y-1 overflow-hidden">
                  {dayTasks.map((t) => {
                    const isCompleted = t.status === 'Completed';
                    const isOverdue = !isCompleted && dateStr < todayKey;
                    const isHigh = t.priority === 'High';

                    return (
                      <div
                        key={t._id}
                        onClick={() => onViewDetails ? onViewDetails(t._id) : onEdit(t)}
                        className={`px-1.5 py-1 rounded-md text-[11px] font-medium truncate cursor-pointer transition flex items-center justify-between space-x-1 ${
                          isCompleted
                            ? 'bg-emerald-100 text-emerald-700 line-through opacity-75'
                            : isOverdue || isHigh
                            ? 'bg-rose-100 text-rose-700 font-semibold'
                            : 'bg-[#FFF0ED] text-[#E44332]'
                        }`}
                        title={`${t.title} — Deadline: ${formatDeadlineLabel(dateStr)} (${t.status})`}
                      >
                        <div className="flex items-center space-x-1 min-w-0">
                          <span className="w-1.5 h-1.5 rounded-full bg-current shrink-0" />
                          <span className="truncate">{t.title}</span>
                        </div>
                        <span className="text-[9px] font-bold uppercase shrink-0 opacity-80">
                          {isCompleted ? 'Done' : isOverdue ? 'Due' : t.priority?.[0] || ''}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Task Deadlines Overview List */}
      <div className="bg-white rounded-2xl shadow-sm border border-stone-200 p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-slate-800 flex items-center space-x-2">
              <span>📅</span>
              <span>Task Deadlines</span>
            </h3>
            <p className="text-xs text-slate-400">
              View every task&apos;s deadline or assign a due date to unscheduled tasks.
            </p>
          </div>
          <span className="text-xs font-semibold text-slate-500">
            {tasksWithDeadlines.length} of {tasks.length} scheduled
          </span>
        </div>

        {tasks.length === 0 ? (
          <div className="text-center py-6 text-xs text-slate-400">
            No tasks in this workspace yet. Hover any calendar date and click + to create one with a deadline.
          </div>
        ) : (
          <div className="divide-y divide-stone-100">
            {tasksWithDeadlines.map((t) => {
              const isCompleted = t.status === 'Completed';
              const isOverdue = !isCompleted && t._dateKey < todayKey;
              return (
                <div
                  key={t._id}
                  className="py-3 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                >
                  <div className="flex items-center space-x-2.5 min-w-0">
                    <span
                      className={`px-2 py-0.5 rounded-md font-bold shrink-0 ${
                        isCompleted
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : isOverdue
                          ? 'bg-rose-50 text-rose-700 border border-rose-200'
                          : 'bg-[#FFF0ED] text-[#E44332] border border-[#E44332]/30'
                      }`}
                    >
                      {formatDeadlineLabel(t._dateKey)}
                    </span>
                    <button
                      onClick={() => (onViewDetails ? onViewDetails(t._id) : onEdit(t))}
                      className="font-bold text-slate-800 hover:text-[#E44332] truncate text-left transition"
                    >
                      {t.title}
                    </button>
                  </div>

                  <div className="flex items-center space-x-2 shrink-0">
                    <span className="text-[11px] text-slate-500 bg-stone-100 px-2 py-0.5 rounded">
                      {t.status}
                    </span>
                    <button
                      onClick={() => jumpToDateKey(t._dateKey)}
                      className="text-[11px] font-semibold text-[#E44332] hover:underline px-2 py-0.5"
                    >
                      Show on Calendar
                    </button>
                    <button
                      onClick={() => onEdit(t)}
                      className="text-[11px] font-semibold text-slate-600 hover:text-slate-900 px-2 py-0.5 rounded bg-stone-100 hover:bg-stone-200 transition"
                    >
                      Edit Date
                    </button>
                  </div>
                </div>
              );
            })}

            {tasksWithoutDeadlines.map((t) => (
              <div
                key={t._id}
                className="py-3 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
              >
                <div className="flex items-center space-x-2.5 min-w-0">
                  <span className="px-2 py-0.5 rounded-md font-semibold bg-stone-100 text-slate-500 border border-stone-200 shrink-0">
                    No deadline
                  </span>
                  <button
                    onClick={() => (onViewDetails ? onViewDetails(t._id) : onEdit(t))}
                    className="font-semibold text-slate-700 hover:text-[#E44332] truncate text-left transition"
                  >
                    {t.title}
                  </button>
                </div>

                <button
                  onClick={() => onEdit(t)}
                  className="text-[11px] font-bold text-[#E44332] bg-[#FFF0ED] hover:bg-[#FFE1DF] border border-[#E44332]/30 px-2.5 py-1 rounded-lg transition self-start sm:self-auto shrink-0"
                >
                  + Set Deadline
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default CalendarView;

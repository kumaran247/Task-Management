import { useState, useRef, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import NotificationCenter from './NotificationCenter';

const TopNavbar = ({ onOpenSidebar, searchTerm, setSearchTerm, onNewTask, tasks, onNotificationClick, setCurrentTab }) => {
  const { user } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const [showNotifications, setShowNotifications] = useState(false);
  const notifRef = useRef(null);

  // Compute notifications count (overdue tasks + due today)
  const todayStr = new Date().toISOString().split('T')[0];
  const overdueTasks = tasks.filter(
    (t) => t.dueDate && t.status !== 'Completed' && new Date(t.dueDate) < new Date(todayStr)
  );
  const dueTodayTasks = tasks.filter(
    (t) => t.dueDate && t.status !== 'Completed' && t.dueDate.split('T')[0] === todayStr
  );
  const notifCount = overdueTasks.length + dueTodayTasks.length;

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (notifRef.current && !notifRef.current.contains(event.target)) {
        setShowNotifications(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <header className="sticky top-0 z-30 h-16 bg-[#FFFDF9]/85 dark:bg-slate-900/80 backdrop-blur-md border-b border-stone-200 dark:border-slate-800/80 px-4 sm:px-6 flex items-center justify-between">
      {/* Left: Mobile Toggle */}
      <div className="flex items-center space-x-3">
        <button
          onClick={onOpenSidebar}
          className="p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-stone-100 dark:hover:bg-slate-800 lg:hidden"
        >
          <span className="text-xl">☰</span>
        </button>
      </div>

      {/* Right Actions */}
      <div className="flex items-center space-x-2 sm:space-x-3 ml-4">
        {/* AI Assistant Quick Button */}
        <button
          onClick={() => setCurrentTab('ai')}
          className="hidden sm:flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#E44332]/10 via-amber-500/10 to-orange-500/10 border border-[#E44332]/25 text-[#E44332] dark:text-[#F87171] text-xs font-semibold hover:bg-[#E44332]/15 transition"
        >
          <span>🤖</span>
          <span>TaskFlow AI</span>
        </button>

        {/* Notifications Popover */}
        <div className="relative" ref={notifRef}>
          <button
            onClick={() => setShowNotifications(!showNotifications)}
            className="relative p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-stone-100 dark:hover:bg-slate-800 transition"
            title="Notifications"
          >
            <span className="text-lg">🔔</span>
            {notifCount > 0 && (
              <span className="absolute top-1.5 right-1.5 w-4 h-4 bg-[#E44332] text-white rounded-full text-[10px] font-bold flex items-center justify-center animate-pulse">
                {notifCount}
              </span>
            )}
          </button>

          {showNotifications && (
            <div className="absolute right-0 mt-2 w-80 sm:w-96 z-50">
              <NotificationCenter
                tasks={tasks}
                onClose={() => setShowNotifications(false)}
                onTaskClick={(task) => {
                  setShowNotifications(false);
                  if (onNotificationClick) onNotificationClick(task);
                }}
              />
            </div>
          )}
        </div>

        {/* Quick Theme Toggle */}
        <button
          onClick={toggleTheme}
          className="p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-stone-100 dark:hover:bg-slate-800 transition"
          title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
        >
          <span className="text-lg">{isDark ? '☀️' : '🌙'}</span>
        </button>

        {/* Primary + New Task Button */}
        <button
          onClick={onNewTask}
          className="flex items-center space-x-1.5 bg-[#E44332] hover:bg-[#D33E31] active:scale-95 text-white text-sm font-semibold px-4 py-2 rounded-xl shadow-md shadow-[#E44332]/25 transition duration-150"
        >
          <span className="text-base font-bold">+</span>
          <span className="hidden sm:inline">New Task</span>
        </button>
      </div>
    </header>
  );
};

export default TopNavbar;

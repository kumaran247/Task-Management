import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import Logo from './Logo';

const Sidebar = ({ currentTab, setCurrentTab, selectedProject, setSelectedProject, isOpen, setIsOpen }) => {
  const { user, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();

  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: '🏠' },
    { id: 'tasks', label: 'My Tasks', icon: '📋' },
    { id: 'projects', label: 'Projects', icon: '📁' },
    { id: 'kanban', label: 'Kanban Board', icon: '📌' },
    { id: 'calendar', label: 'Calendar', icon: '📅' },
    { id: 'analytics', label: 'Analytics', icon: '📊' },
    { id: 'ai', label: 'AI Assistant', icon: '🤖', badge: 'AI' },
  ];

  const quickProjects = [
    { name: 'Website Redesign', icon: '🚀', color: 'bg-[#E44332]' },
    { name: 'Mobile App', icon: '📱', color: 'bg-purple-500' },
    { name: 'API Platform', icon: '⚡', color: 'bg-emerald-500' },
    { name: 'General', icon: '📁', color: 'bg-amber-500' },
  ];

  const handleNavClick = (tabId) => {
    setCurrentTab(tabId);
    if (window.innerWidth < 1024 && setIsOpen) {
      setIsOpen(false);
    }
  };

  return (
    <>
      {/* Mobile backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm z-40 lg:hidden"
          onClick={() => setIsOpen(false)}
        />
      )}

      <aside
        className={`fixed top-0 left-0 bottom-0 w-64 bg-white dark:bg-slate-900 border-r border-stone-200 dark:border-slate-800/80 flex flex-col z-50 transition-transform duration-300 ease-in-out lg:translate-x-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand Header */}
        <div className="h-16 px-6 border-b border-stone-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center space-x-3 cursor-pointer" onClick={() => handleNavClick('dashboard')}>
            <Logo size="md" />
            <div>
              <span className="text-xl font-extrabold tracking-tight bg-gradient-to-r from-[#E44332] via-[#D33E31] to-[#991B1B] dark:from-[#F87171] dark:via-[#EF4444] dark:to-[#FCA5A5] bg-clip-text text-transparent">
                TaskFlow
              </span>
              <span className="block text-[10px] uppercase tracking-wider font-semibold text-slate-400 dark:text-slate-500 -mt-1">
                Workspace
              </span>
            </div>
          </div>

          <button
            onClick={() => setIsOpen(false)}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-stone-100 dark:hover:bg-slate-800 lg:hidden"
          >
            ✕
          </button>
        </div>

        {/* Scrollable Navigation */}
        <div className="flex-1 overflow-y-auto px-4 py-5 space-y-6">
          {/* Main Navigation */}
          <div>
            <div className="px-3 mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              Navigation
            </div>
            <nav className="space-y-1">
              {navItems.map((item) => {
                const isActive = currentTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => handleNavClick(item.id)}
                    className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-150 ${
                      isActive
                        ? 'bg-[#E44332] text-white shadow-md shadow-[#E44332]/25 font-semibold'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-stone-100 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <div className="flex items-center space-x-3">
                      <span className="text-base">{item.icon}</span>
                      <span>{item.label}</span>
                    </div>
                    {item.badge && (
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider ${
                        isActive ? 'bg-white/20 text-white' : 'bg-gradient-to-r from-amber-500 to-[#E44332] text-white shadow-sm'
                      }`}>
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Quick Projects */}
          <div>
            <div className="px-3 mb-2 flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                Projects
              </span>
              <button
                onClick={() => handleNavClick('projects')}
                className="text-xs text-[#E44332] dark:text-[#F87171] hover:underline"
              >
                View all
              </button>
            </div>
            <div className="space-y-1">
              {quickProjects.map((proj) => {
                const isSelected = selectedProject === proj.name && currentTab === 'tasks';
                return (
                  <button
                    key={proj.name}
                    onClick={() => {
                      setSelectedProject(proj.name);
                      handleNavClick('tasks');
                    }}
                    className={`w-full flex items-center space-x-3 px-3 py-2 rounded-xl text-xs font-medium transition ${
                      isSelected
                        ? 'bg-[#FFF0ED] dark:bg-[#42100C]/50 text-[#E44332] dark:text-[#F87171] font-semibold'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-stone-100 dark:hover:bg-slate-800/40 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    <span className="text-sm">{proj.icon}</span>
                    <span className="truncate">{proj.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* User Profile & Footer Controls */}
        <div className="p-4 border-t border-stone-200 dark:border-slate-800/80 bg-[#FFFDF9]/60 dark:bg-slate-900/50 space-y-3">
          {/* Dark / Light Mode Switcher */}
          <button
            onClick={toggleTheme}
            className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-stone-200/70 dark:bg-slate-800/70 text-slate-700 dark:text-slate-200 text-xs font-medium hover:bg-stone-300/70 dark:hover:bg-slate-700/70 transition"
          >
            <div className="flex items-center space-x-2">
              <span>{isDark ? '🌙' : '☀️'}</span>
              <span>{isDark ? 'Dark Mode' : 'Light Mode'}</span>
            </div>
            <span className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold">Toggle</span>
          </button>

          {/* User Card */}
          <div className="flex items-center justify-between pt-1">
            <div
              className="flex items-center space-x-3 cursor-pointer min-w-0"
              onClick={() => handleNavClick('profile')}
            >
              <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-[#E44332] to-amber-500 flex items-center justify-center text-white font-bold text-sm shadow">
                {user?.name ? user.name.charAt(0).toUpperCase() : 'U'}
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold text-slate-800 dark:text-slate-100 truncate">
                  {user?.name || 'Kumaran'}
                </div>
                <div className="text-[11px] text-slate-400 truncate">
                  {user?.email || 'kumaran@gmail.com'}
                </div>
              </div>
            </div>

            <button
              onClick={logout}
              title="Logout"
              className="p-2 rounded-lg text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition"
            >
              🚪
            </button>
          </div>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;

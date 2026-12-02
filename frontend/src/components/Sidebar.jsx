import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import Logo from './Logo';

const Sidebar = ({ currentTab, setCurrentTab, selectedProject, setSelectedProject, isOpen, setIsOpen }) => {
  const { user, logout } = useAuth();
  const [avatarError, setAvatarError] = useState(false);
  const avatarUrl = user?.photoURL || user?.avatar;
  const displayName = user?.displayName || user?.name || 'User';

  useEffect(() => {
    setAvatarError(false);
  }, [avatarUrl, user?.uid, user?.id]);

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
        className={`fixed top-0 left-0 bottom-0 w-64 bg-white border-r border-stone-200 flex flex-col z-50 transition-transform duration-300 ease-in-out lg:translate-x-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand Header */}
        <div className="h-16 px-6 border-b border-stone-200 flex items-center justify-between">
          <div className="flex items-center space-x-3 cursor-pointer" onClick={() => handleNavClick('dashboard')}>
            <Logo size="md" />
            <div>
              <span className="text-xl font-extrabold tracking-tight bg-gradient-to-r from-[#E44332] via-[#D33E31] to-[#991B1B] bg-clip-text text-transparent">
                TaskFlow
              </span>
              <span className="block text-[10px] uppercase tracking-wider font-semibold text-slate-400 -mt-1">
                Workspace
              </span>
            </div>
          </div>

          <button
            onClick={() => setIsOpen(false)}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-stone-100 lg:hidden"
          >
            ✕
          </button>
        </div>

        {/* Scrollable Navigation */}
        <div className="flex-1 overflow-y-auto px-4 py-5 space-y-6">
          {/* Main Navigation */}
          <div>
            <div className="px-3 mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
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
                        : 'text-slate-600 hover:bg-stone-100 hover:text-slate-900'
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
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Projects
              </span>
              <button
                onClick={() => handleNavClick('projects')}
                className="text-xs text-[#E44332] hover:underline"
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
                        ? 'bg-[#FFF0ED] text-[#E44332] font-semibold'
                        : 'text-slate-600 hover:bg-stone-100 hover:text-slate-900'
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
        <div className="p-4 border-t border-stone-200 bg-[#FFFDF9]/60 space-y-3">
          {/* User Card */}
          <div className="flex items-center justify-between pt-1">
            <div
              className="flex items-center space-x-3 cursor-pointer min-w-0"
              onClick={() => handleNavClick('profile')}
            >
              <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-[#E44332] to-amber-500 flex items-center justify-center text-white font-bold text-sm shadow overflow-hidden shrink-0">
                {avatarUrl && !avatarError ? (
                  <img
                    src={avatarUrl}
                    alt={displayName}
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarError(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  displayName.charAt(0).toUpperCase()
                )}
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold text-slate-800 truncate">
                  {displayName}
                </div>
                <div className="text-[11px] text-slate-400 truncate">
                  {user?.email || ''}
                </div>
              </div>
            </div>

            <button
              onClick={logout}
              title="Logout"
              className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition"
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

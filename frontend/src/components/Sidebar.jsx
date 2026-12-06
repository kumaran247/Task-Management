import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useWorkspace } from '../context/WorkspaceContext';
import Logo from './Logo';

const Sidebar = ({
  currentTab,
  setCurrentTab,
  selectedProject,
  setSelectedProject,
  isOpen,
  setIsOpen,
  onOpenCreateWorkspace,
}) => {
  const { user, logout } = useAuth();
  const {
    workspaces,
    activeWorkspaceId,
    pendingInvitations,
    projects: workspaceProjects,
    hiddenProjectNames = [],
    isWorkspaceDeactivated,
    switchWorkspace,
  } = useWorkspace();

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
    {
      id: 'workspaces',
      label: 'Workspaces',
      icon: '👥',
      countBadge: pendingInvitations.length > 0 ? pendingInvitations.length : null,
    },
  ];

  const defaultQuickProjects = [
    { name: 'Website Redesign', icon: '🚀' },
    { name: 'Mobile App', icon: '📱' },
    { name: 'API Platform', icon: '⚡' },
    { name: 'General', icon: '📁' },
  ].filter((p) => !hiddenProjectNames.includes(p.name));

  const quickProjects = [...defaultQuickProjects];
  workspaceProjects.forEach((p) => {
    if (!quickProjects.some((q) => q.name === p.name)) {
      quickProjects.push({ name: p.name, icon: p.icon || '💼' });
    }
  });

  const handleNavClick = (tabId) => {
    setCurrentTab(tabId);
    if (window.innerWidth < 1024 && setIsOpen) {
      setIsOpen(false);
    }
  };

  const handleSelectWorkspace = (workspaceId) => {
    if (isWorkspaceDeactivated && isWorkspaceDeactivated(workspaceId)) {
      setCurrentTab('workspaces');
      if (window.innerWidth < 1024 && setIsOpen) {
        setIsOpen(false);
      }
      return;
    }
    switchWorkspace(workspaceId);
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
          {/* Workspace Switcher */}
          <div>
            <div className="px-3 mb-2 flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Workspaces
              </span>
              <div className="flex items-center space-x-1.5">
                <button
                  onClick={() => {
                    if (onOpenCreateWorkspace) {
                      onOpenCreateWorkspace();
                    } else {
                      handleNavClick('workspaces');
                    }
                  }}
                  title="Create New Workspace"
                  className="text-xs font-bold text-[#E44332] hover:bg-[#FFF0ED] px-1.5 py-0.5 rounded-md transition"
                >
                  + New
                </button>
                <button
                  onClick={() => handleNavClick('workspaces')}
                  title="Manage Workspaces"
                  className="text-[11px] font-semibold text-slate-500 hover:text-[#E44332] transition"
                >
                  Manage
                </button>
              </div>
            </div>

            <div className="space-y-1">
              {workspaces.map((ws) => {
                const isDeactivated = isWorkspaceDeactivated && isWorkspaceDeactivated(ws.id);
                const isSelected = ws.id === activeWorkspaceId && !isDeactivated;
                const isPersonal = ws.type === 'personal';

                return (
                  <button
                    key={ws.id}
                    onClick={() => handleSelectWorkspace(ws.id)}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition ${
                      isDeactivated
                        ? 'text-slate-400 bg-slate-50 border border-transparent opacity-75 hover:bg-stone-100'
                        : isSelected
                          ? 'bg-[#FFF0ED] text-[#E44332] border border-[#E44332]/30 font-semibold'
                          : 'text-slate-600 hover:bg-stone-100 hover:text-slate-900 border border-transparent'
                    }`}
                  >
                    <div className="flex items-center space-x-2 min-w-0">
                      <span className="text-sm shrink-0">{isPersonal ? '🔒' : '👥'}</span>
                      <span className="truncate">{ws.name}</span>
                    </div>
                    <span
                      className={`text-[10px] px-1.5 py-0.5 rounded font-semibold shrink-0 ml-1 ${
                        isDeactivated
                          ? 'bg-amber-100 text-amber-800'
                          : isSelected
                            ? 'bg-[#E44332] text-white'
                            : 'bg-stone-100 text-slate-500'
                      }`}
                    >
                      {isDeactivated ? 'Off' : isPersonal ? 'Private' : 'Shared'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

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
                    {item.countBadge && (
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        isActive ? 'bg-white text-[#E44332]' : 'bg-[#E44332] text-white'
                      }`}>
                        {item.countBadge}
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

import { useState, useRef, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useWorkspace } from '../context/WorkspaceContext';
import NotificationCenter, { isOwnComment } from './NotificationCenter';

const TopNavbar = ({ onOpenSidebar, onNewTask, tasks, onNotificationClick, setCurrentTab }) => {
  const { user, preferences } = useAuth();
  const {
    activeWorkspace,
    activeRole,
    pendingInvitations,
    acceptWorkspaceInvitation,
    declineWorkspaceInvitation,
  } = useWorkspace();
  const [showNotifications, setShowNotifications] = useState(false);
  const notifRef = useRef(null);

  const dueAlertsEnabled = preferences?.dueAlertsEnabled !== false;
  const commentAlertsEnabled = preferences?.commentAlertsEnabled !== false;

  // Compute notifications count (pending invitations + enabled comment/due alerts)
  const todayStr = new Date().toISOString().split('T')[0];
  const overdueTasks = dueAlertsEnabled
    ? tasks.filter(
        (t) => t.dueDate && t.status !== 'Completed' && new Date(t.dueDate) < new Date(todayStr)
      )
    : [];
  const dueTodayTasks = dueAlertsEnabled
    ? tasks.filter(
        (t) => t.dueDate && t.status !== 'Completed' && t.dueDate.split('T')[0] === todayStr
      )
    : [];
  const commentMessagesCount =
    commentAlertsEnabled && activeWorkspace?.type !== 'personal'
      ? tasks.reduce(
          (sum, t) =>
            sum +
            (Array.isArray(t.comments)
              ? t.comments.filter((c) => !isOwnComment(c, user)).length
              : 0),
          0
        )
      : 0;
  const notifCount =
    pendingInvitations.length +
    commentMessagesCount +
    overdueTasks.length +
    dueTodayTasks.length;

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
    <header className="sticky top-0 z-30 h-16 bg-[#FFFDF9]/85 backdrop-blur-md border-b border-stone-200 px-4 sm:px-6 flex items-center justify-between">
      {/* Left: Mobile Toggle & Active Workspace Indicator */}
      <div className="flex items-center space-x-3 min-w-0">
        <button
          onClick={onOpenSidebar}
          className="p-2 rounded-xl text-slate-600 hover:bg-stone-100 lg:hidden"
        >
          <span className="text-xl">☰</span>
        </button>

        {activeWorkspace && (
          <button
            onClick={() => setCurrentTab('workspaces')}
            className="flex items-center space-x-2 px-3 py-1.5 rounded-xl bg-white border border-stone-200 hover:border-[#E44332]/40 transition min-w-0"
            title="Switch or Manage Workspace"
          >
            <span className="text-sm shrink-0">
              {activeWorkspace.type === 'personal' ? '🔒' : '👥'}
            </span>
            <span className="text-xs font-bold text-slate-800 truncate max-w-[140px] sm:max-w-[220px]">
              {activeWorkspace.name}
            </span>
            <span className="hidden sm:inline-block text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-stone-100 text-slate-600 shrink-0">
              {activeWorkspace.type === 'personal' ? 'Personal' : activeRole}
            </span>
          </button>
        )}
      </div>

      {/* Right Actions */}
      <div className="flex items-center space-x-2 sm:space-x-3 ml-4">
        {/* Pending Invitations Shortcut */}
        {pendingInvitations.length > 0 && (
          <button
            onClick={() => setCurrentTab('workspaces')}
            className="flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-[#FFF0ED] border border-[#E44332]/30 text-[#E44332] text-xs font-bold hover:bg-[#FFE1DF] transition"
          >
            <span>📩</span>
            <span>{pendingInvitations.length} Invite{pendingInvitations.length > 1 ? 's' : ''}</span>
          </button>
        )}

        {/* AI Assistant Quick Button */}
        <button
          onClick={() => setCurrentTab('ai')}
          className="hidden sm:flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#E44332]/10 via-amber-500/10 to-orange-500/10 border border-[#E44332]/25 text-[#E44332] text-xs font-semibold hover:bg-[#E44332]/15 transition"
        >
          <span>🤖</span>
          <span>TaskFlow AI</span>
        </button>

        {/* Notifications Popover */}
        <div className="relative" ref={notifRef}>
          <button
            onClick={() => setShowNotifications(!showNotifications)}
            className="relative p-2 rounded-xl text-slate-600 hover:bg-stone-100 transition"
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
                pendingInvitations={pendingInvitations}
                showCommentNotifications={commentAlertsEnabled && activeWorkspace?.type !== 'personal'}
                showDueNotifications={dueAlertsEnabled}
                currentUser={user}
                onAcceptInvitation={acceptWorkspaceInvitation}
                onDeclineInvitation={declineWorkspaceInvitation}
                onClose={() => setShowNotifications(false)}
                onTaskClick={(task, notif) => {
                  setShowNotifications(false);
                  if (onNotificationClick) onNotificationClick(task, notif);
                }}
              />
            </div>
          )}
        </div>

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

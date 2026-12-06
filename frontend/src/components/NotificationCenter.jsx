import { useState } from 'react';

export const isOwnComment = (comment, currentUser) => {
  if (!comment || !currentUser) return false;
  const myUid = currentUser.uid || currentUser.id || currentUser._id || '';
  const myEmail = (currentUser.email || '').trim().toLowerCase();
  const myName = (
    currentUser.displayName ||
    currentUser.name ||
    (myEmail ? myEmail.split('@')[0] : '')
  )
    .trim()
    .toLowerCase();

  if (comment.userId && myUid && String(comment.userId) === String(myUid)) {
    return true;
  }
  if (
    comment.userEmail &&
    myEmail &&
    String(comment.userEmail).trim().toLowerCase() === myEmail
  ) {
    return true;
  }
  if (
    !comment.userId &&
    !comment.userEmail &&
    comment.user &&
    myName &&
    String(comment.user).trim().toLowerCase() === myName
  ) {
    return true;
  }
  return false;
};

const NotificationCenter = ({
  tasks,
  pendingInvitations = [],
  showCommentNotifications = true,
  showDueNotifications = true,
  currentUser = null,
  onAcceptInvitation,
  onDeclineInvitation,
  onClose,
  onTaskClick,
}) => {
  const [busyInviteId, setBusyInviteId] = useState('');
  const [inviteError, setInviteError] = useState('');

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const notifications = [];

  if (showCommentNotifications) {
    const commentNotifications = [];
    tasks.forEach((task) => {
      if (!Array.isArray(task.comments) || task.comments.length === 0) return;
      task.comments.forEach((c, idx) => {
        if (isOwnComment(c, currentUser)) return;
        const sender = c.user || 'Member';
        const createdMs = c.createdAt ? new Date(c.createdAt).getTime() : 0;
        commentNotifications.push({
          id: `comment-${task._id}-${idx}-${c.createdAt || idx}`,
          type: 'comment',
          isComment: true,
          icon: '💬',
          title: `Message on "${task.title}"`,
          message: `${sender}: "${c.text}"`,
          task,
          createdMs,
          time: c.createdAt
            ? new Date(c.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
            : 'Comment',
        });
      });
    });
    commentNotifications.sort((a, b) => b.createdMs - a.createdMs);
    notifications.push(...commentNotifications);
  }

  if (showDueNotifications) {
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
  }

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

  const totalBadgeCount = pendingInvitations.length + notifications.length;

  const handleInviteResponse = async (inv, accept) => {
    setInviteError('');
    setBusyInviteId(inv.id);
    try {
      if (accept && onAcceptInvitation) {
        await onAcceptInvitation(inv);
      } else if (!accept && onDeclineInvitation) {
        await onDeclineInvitation(inv);
      }
    } catch (err) {
      setInviteError(err?.message || 'Unable to process invitation.');
    } finally {
      setBusyInviteId('');
    }
  };

  return (
    <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
      <div className="px-4 py-3.5 border-b border-stone-200 flex items-center justify-between bg-[#FFFDF9]/50">
        <div className="flex items-center space-x-2">
          <span className="text-base">🔔</span>
          <span className="font-bold text-sm text-slate-800">Notifications</span>
          <span className="text-xs bg-[#FFF0ED] text-[#E44332] border border-[#E44332]/30 font-bold px-2 py-0.5 rounded-full">
            {totalBadgeCount}
          </span>
        </div>
        <button
          onClick={onClose}
          className="text-xs text-slate-400 hover:text-slate-600 p-1 rounded-lg"
        >
          ✕
        </button>
      </div>

      {inviteError && (
        <div className="px-4 py-2 bg-rose-50 border-b border-rose-200 text-rose-700 text-[11px] font-semibold">
          {inviteError}
        </div>
      )}

      <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
        {pendingInvitations.map((inv) => {
          const inviterName = inv.invitedByName || inv.invitedByEmail || 'Workspace Admin';
          const isBusy = busyInviteId === inv.id;
          return (
            <div
              key={`inv-notif-${inv.id}`}
              className="p-3.5 bg-[#FFF0ED]/40 flex items-start space-x-3"
            >
              <div className="text-xl mt-0.5">📩</div>
              <div className="flex-1 min-w-0 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800">
                    Shared Workspace Invitation
                  </span>
                  <span className="text-[10px] text-[#E44332] font-bold">
                    Pending
                  </span>
                </div>
                <p className="text-xs text-slate-700 leading-relaxed">
                  <strong>{inviterName}</strong> invites you to a shared workspace{' '}
                  <strong>"{inv.workspaceName}"</strong>.
                </p>
                <div className="flex items-center space-x-2">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleInviteResponse(inv, true)}
                    className="px-3 py-1 bg-[#E44332] hover:bg-[#D33E31] disabled:opacity-60 text-white text-[11px] font-bold rounded-lg transition"
                  >
                    {isBusy ? 'Processing...' : 'Accept'}
                  </button>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleInviteResponse(inv, false)}
                    className="px-3 py-1 bg-white hover:bg-stone-100 border border-stone-200 text-slate-700 text-[11px] font-semibold rounded-lg transition"
                  >
                    Deny
                  </button>
                </div>
              </div>
            </div>
          );
        })}

        {totalBadgeCount === 0 ? (
          <div className="p-8 text-center text-slate-400 text-xs">
            <span className="text-2xl block mb-1">✨</span>
            All caught up! No pending alerts or overdue tasks.
          </div>
        ) : (
          notifications.map((notif) => (
            <div
              key={notif.id}
              onClick={() => notif.task && onTaskClick(notif.task, notif)}
              className={`p-3.5 flex items-start space-x-3 transition cursor-pointer hover:bg-slate-50 ${
                notif.type === 'danger'
                  ? 'bg-rose-50/40'
                  : notif.type === 'warning'
                  ? 'bg-amber-50/40'
                  : notif.type === 'comment'
                  ? 'bg-sky-50/40'
                  : ''
              }`}
            >
              <div className="text-xl mt-0.5">{notif.icon}</div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800">
                    {notif.title}
                  </span>
                  <span className="text-[10px] text-slate-400 font-medium">
                    {notif.time}
                  </span>
                </div>
                <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                  {notif.message}
                </p>
              </div>
            </div>
          ))
        )}
      </div>

      <div className="px-4 py-2 bg-slate-50 border-t border-slate-200 text-center">
        <span className="text-[11px] text-slate-400 font-medium">
          TaskFlow Automated Notification Engine
        </span>
      </div>
    </div>
  );
};

export default NotificationCenter;

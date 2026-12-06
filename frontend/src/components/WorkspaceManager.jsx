import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useWorkspace } from '../context/WorkspaceContext';
import { MAX_SHARED_ADMINS, MAX_SHARED_MEMBERS } from '../services/workspaceService';

const RoleBadge = ({ role, workspaceType = 'shared' }) => {
  const normalized = workspaceType === 'shared' && role === 'owner' ? 'admin' : role;
  const styles = {
    owner: 'bg-[#FFF0ED] text-[#E44332] border-[#E44332]/30',
    admin: 'bg-[#FFF0ED] text-[#E44332] border-[#E44332]/30',
    member: 'bg-slate-100 text-slate-700 border-slate-200',
  };
  const label = normalized ? normalized.charAt(0).toUpperCase() + normalized.slice(1) : 'Member';
  return (
    <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${styles[normalized] || styles.member}`}>
      {label}
    </span>
  );
};

const MemberStatusBadge = ({ status }) => {
  const isDeactivated = status === 'deactivated';
  return (
    <span
      className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
        isDeactivated
          ? 'bg-amber-50 text-amber-800 border-amber-200'
          : 'bg-emerald-50 text-emerald-700 border-emerald-200'
      }`}
    >
      {isDeactivated ? 'Deactivated' : 'Active'}
    </span>
  );
};

const MemberAvatar = ({ member }) => {
  const [imgError, setImgError] = useState(false);
  const name = member?.displayName || member?.email || 'User';
  const photo = member?.photoURL;

  return (
    <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-[#E44332] to-amber-500 flex items-center justify-center text-white font-bold text-sm overflow-hidden shrink-0">
      {photo && !imgError ? (
        <img
          src={photo}
          alt={name}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        name.charAt(0).toUpperCase()
      )}
    </div>
  );
};

const formatCreatedDate = (value) => {
  if (!value) return 'Available on sync';
  const d = typeof value?.toDate === 'function' ? value.toDate() : new Date(value);
  if (Number.isNaN(d.getTime())) return 'Available on sync';
  return d.toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const WorkspaceManager = ({ openCreateInitially = false, onResetOpenCreate }) => {
  const { user } = useAuth();
  const userKey = user?.uid || user?.id;
  const {
    workspaces,
    activeWorkspace,
    activeRole,
    personalDeleted,
    members,
    pendingInvitations,
    workspaceInvitations,
    isFirebaseSession,
    migrationStatus,
    isWorkspaceDeactivated,
    isCurrentMemberDeactivated,
    switchWorkspace,
    setWorkspaceActivation,
    createWorkspace,
    updateWorkspace,
    removeWorkspace,
    restorePersonalWorkspace,
    inviteMember,
    acceptWorkspaceInvitation,
    declineWorkspaceInvitation,
    revokeInvitation,
    toggleMemberActive,
    kickMember,
    leaveWorkspace,
    transferOwnership,
  } = useWorkspace();

  const [showCreateForm, setShowCreateForm] = useState(openCreateInitially);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newType, setNewType] = useState('personal');
  const [createInviteEmail, setCreateInviteEmail] = useState('');
  const [createInviteRole, setCreateInviteRole] = useState('member');
  const [createInviteList, setCreateInviteList] = useState([]);

  const [detailWorkspaceId, setDetailWorkspaceId] = useState(null);
  const [showRenameForm, setShowRenameForm] = useState(false);
  const [editName, setEditName] = useState('');
  const [editDesc, setEditDesc] = useState('');

  const [inviteEmail, setInviteEmail] = useState('');

  const [busyAction, setBusyAction] = useState('');
  const [feedback, setFeedback] = useState({ type: '', text: '' });
  const [confirmDialog, setConfirmDialog] = useState(null);

  const detailWorkspace = detailWorkspaceId
    ? workspaces.find((w) => w.id === detailWorkspaceId) || null
    : null;

  useEffect(() => {
    if (openCreateInitially) {
      setShowCreateForm(true);
      setDetailWorkspaceId(null);
      if (onResetOpenCreate) onResetOpenCreate();
    }
  }, [openCreateInitially, onResetOpenCreate]);

  useEffect(() => {
    if (detailWorkspace) {
      setEditName(detailWorkspace.name || '');
      setEditDesc(detailWorkspace.description || '');
    }
  }, [detailWorkspace?.id, detailWorkspace?.name, detailWorkspace?.description]);

  const showMessage = (type, text) => {
    setFeedback({ type, text });
  };

  const resetCreateForm = () => {
    setNewName('');
    setNewDesc('');
    setNewType('personal');
    setCreateInviteEmail('');
    setCreateInviteRole('member');
    setCreateInviteList([]);
  };

  const handleOpenWorkspaceDetails = (ws) => {
    setFeedback({ type: '', text: '' });
    setShowRenameForm(false);
    setDetailWorkspaceId(ws.id);
    if (!isWorkspaceDeactivated(ws.id)) {
      switchWorkspace(ws.id);
    }
  };

  const hasInvitedAdmin = createInviteList.some((item) => item.role === 'admin');
  const createCreatorRole = hasInvitedAdmin ? 'member' : 'admin';
  const createNonAdminMembersCount =
    createInviteList.filter((item) => item.role !== 'admin').length +
    (hasInvitedAdmin ? 1 : 0);

  const handleAddCreateInvitee = () => {
    const clean = createInviteEmail.trim().toLowerCase();
    if (!clean || !clean.includes('@')) {
      showMessage('error', 'Please enter a valid email address to add.');
      return;
    }
    if (clean === (user?.email || '').toLowerCase()) {
      showMessage('error', 'You are already included in the workspace by default.');
      return;
    }
    if (createInviteList.some((item) => item.email === clean)) {
      showMessage('error', 'That person is already in the added members list.');
      return;
    }
    if (createInviteRole === 'admin' && hasInvitedAdmin) {
      showMessage('error', `Maximum ${MAX_SHARED_ADMINS} Admin is allowed per shared workspace.`);
      return;
    }
    if (createInviteRole === 'member' && createNonAdminMembersCount >= MAX_SHARED_MEMBERS) {
      showMessage('error', `Maximum of ${MAX_SHARED_MEMBERS} members allowed per shared workspace.`);
      return;
    }

    setFeedback({ type: '', text: '' });
    setCreateInviteList((prev) => [...prev, { email: clean, role: createInviteRole }]);
    setCreateInviteEmail('');
    setCreateInviteRole('member');
  };

  const handleCreateInviteeRoleChange = (email, nextRole) => {
    if (nextRole === 'admin') {
      const anotherAdmin = createInviteList.find(
        (item) => item.role === 'admin' && item.email !== email
      );
      if (anotherAdmin) {
        showMessage('error', `Maximum ${MAX_SHARED_ADMINS} Admin is allowed per shared workspace.`);
        return;
      }
    } else {
      const currentAdmin = createInviteList.find(
        (item) => item.email === email && item.role === 'admin'
      );
      if (currentAdmin) {
        // Switching the invited Admin back to Member returns Admin to the creator,
        // so non-admin member count remains unchanged (still +1 member, -1 creator member).
      }
    }
    setFeedback({ type: '', text: '' });
    setCreateInviteList((prev) =>
      prev.map((item) => (item.email === email ? { ...item, role: nextRole } : item))
    );
  };

  const handleRemoveCreateInvitee = (emailToRemove) => {
    setCreateInviteList((prev) => prev.filter((item) => item.email !== emailToRemove));
  };

  const handleCreateWorkspace = async (e) => {
    e.preventDefault();
    setFeedback({ type: '', text: '' });
    setBusyAction('create');
    try {
      let pendingList = [];
      if (newType === 'shared') {
        pendingList = [...createInviteList];
        const typedEmail = createInviteEmail.trim().toLowerCase();
        if (typedEmail) {
          if (!typedEmail.includes('@')) {
            showMessage('error', 'Please enter a valid teammate email address or clear the member input.');
            setBusyAction('');
            return;
          }
          if (
            typedEmail !== (user?.email || '').toLowerCase() &&
            !pendingList.some((i) => i.email === typedEmail)
          ) {
            if (createInviteRole === 'admin' && pendingList.some((i) => i.role === 'admin')) {
              showMessage('error', `Maximum ${MAX_SHARED_ADMINS} Admin is allowed per shared workspace.`);
              setBusyAction('');
              return;
            }
            const nextHasAdmin = createInviteRole === 'admin' || pendingList.some((i) => i.role === 'admin');
            const nextMemberCount =
              pendingList.filter((i) => i.role !== 'admin').length +
              (createInviteRole !== 'admin' ? 1 : 0) +
              (nextHasAdmin ? 1 : 0);
            if (nextMemberCount > MAX_SHARED_MEMBERS) {
              showMessage('error', `Maximum of ${MAX_SHARED_MEMBERS} members allowed per shared workspace.`);
              setBusyAction('');
              return;
            }
            pendingList.push({ email: typedEmail, role: createInviteRole });
          }
        }
      }

      const result = await createWorkspace({
        name: newName,
        description: newDesc,
        type: newType,
        invitees: pendingList,
      });

      const createdTypeLabel = newType === 'personal' ? 'Private Personal' : 'Shared';
      resetCreateForm();
      setShowCreateForm(false);

      if (result?.inviteWarnings?.length > 0) {
        showMessage(
          'error',
          `${createdTypeLabel} workspace created, but some member invitations failed: ${result.inviteWarnings.join('; ')}`
        );
      } else if (newType === 'shared' && pendingList.length > 0) {
        showMessage(
          'success',
          `Shared workspace created and ${pendingList.length} invitation${pendingList.length > 1 ? 's' : ''} sent.`
        );
      } else {
        showMessage('success', `${createdTypeLabel} workspace created and selected.`);
      }
    } catch (err) {
      showMessage('error', err?.message || 'Failed to create workspace.');
    } finally {
      setBusyAction('');
    }
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    if (!detailWorkspace) return;
    setFeedback({ type: '', text: '' });
    setBusyAction('settings');
    try {
      await updateWorkspace({
        name: editName,
        description: editDesc,
        workspaceId: detailWorkspace.id,
      });
      setShowRenameForm(false);
      showMessage('success', 'Workspace renamed successfully.');
    } catch (err) {
      showMessage('error', err?.message || 'Failed to update workspace name.');
    } finally {
      setBusyAction('');
    }
  };

  const handleSendInvite = async (e) => {
    e.preventDefault();
    if (!detailWorkspace) return;
    setFeedback({ type: '', text: '' });
    setBusyAction('invite');
    try {
      await inviteMember({
        email: inviteEmail,
        role: 'member',
        workspace: detailWorkspace,
      });
      setInviteEmail('');
      showMessage('success', `Invitation sent to ${inviteEmail.trim()}.`);
    } catch (err) {
      showMessage('error', err?.message || 'Failed to send invitation.');
    } finally {
      setBusyAction('');
    }
  };

  const handleToggleMemberActive = async (member) => {
    const currentlyDeactivated = member.status === 'deactivated';
    setFeedback({ type: '', text: '' });
    setBusyAction(`member-status-${member.uid}`);
    try {
      await toggleMemberActive(member.uid, currentlyDeactivated);
      showMessage(
        'success',
        `${member.displayName || member.email} is now ${currentlyDeactivated ? 'Active' : 'Deactivated'}.`
      );
    } catch (err) {
      showMessage('error', err?.message || 'Failed to update member status.');
    } finally {
      setBusyAction('');
    }
  };

  const handleAcceptInvite = async (inv) => {
    setFeedback({ type: '', text: '' });
    setBusyAction(`accept-${inv.id}`);
    try {
      await acceptWorkspaceInvitation(inv);
      showMessage('success', `Joined "${inv.workspaceName}".`);
    } catch (err) {
      showMessage('error', err?.message || 'Failed to accept invitation.');
    } finally {
      setBusyAction('');
    }
  };

  const handleDeclineInvite = async (inv) => {
    setFeedback({ type: '', text: '' });
    setBusyAction(`decline-${inv.id}`);
    try {
      await declineWorkspaceInvitation(inv);
      showMessage('success', `Denied invitation to "${inv.workspaceName}".`);
    } catch (err) {
      showMessage('error', err?.message || 'Failed to deny invitation.');
    } finally {
      setBusyAction('');
    }
  };

  const runConfirmedAction = async () => {
    if (!confirmDialog) return;
    const action = confirmDialog;
    setConfirmDialog(null);
    setFeedback({ type: '', text: '' });
    setBusyAction(action.key);
    try {
      await action.onConfirm();
      if (action.onAfterSuccess) action.onAfterSuccess();
      if (action.successText) {
        showMessage('success', action.successText);
      }
    } catch (err) {
      showMessage('error', err?.message || 'Operation failed.');
    } finally {
      setBusyAction('');
    }
  };

  const personalWorkspaces = workspaces.filter((w) => w.type === 'personal');
  const sharedWorkspaces = workspaces.filter((w) => w.type === 'shared');

  const isDetailSelfDeactivated = Boolean(
    detailWorkspace &&
      detailWorkspace.id === activeWorkspace?.id &&
      isCurrentMemberDeactivated
  );
  const isDetailDeactivated = detailWorkspace
    ? isWorkspaceDeactivated(detailWorkspace.id) || isDetailSelfDeactivated
    : false;
  const isDetailAdmin = detailWorkspace
    ? detailWorkspace.type === 'personal' || detailWorkspace.ownerId === userKey
    : false;
  const isDetailActiveSelected =
    detailWorkspace && activeWorkspace?.id === detailWorkspace.id && !isDetailDeactivated;

  const detailMembers = detailWorkspace?.type === 'shared'
    ? detailWorkspace.localOnly || detailWorkspace.backendOnly || !isFirebaseSession
      ? Array.isArray(detailWorkspace.members)
        ? detailWorkspace.members
        : Array.isArray(detailWorkspace.localMembers)
          ? detailWorkspace.localMembers
          : members
      : members
    : [];
  const detailNonAdminCount = detailMembers.filter(
    (m) => m.uid !== detailWorkspace?.ownerId && m.role !== 'owner'
  ).length;
  const detailPendingMemberInvitesCount = workspaceInvitations.filter(
    (inv) => inv.status === 'pending' && inv.role !== 'admin'
  ).length;
  const detailUsedMembersSlots = detailNonAdminCount + detailPendingMemberInvitesCount;

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            Workspaces & Team Collaboration
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Switch between your private Personal Workspaces and collaborative Shared Workspaces.
          </p>
        </div>

        <button
          onClick={() => {
            setDetailWorkspaceId(null);
            setShowCreateForm((prev) => !prev);
          }}
          className="px-4 py-2 bg-[#E44332] hover:bg-[#D33E31] text-white text-xs font-bold rounded-xl shadow-md shadow-[#E44332]/25 transition self-start"
        >
          {showCreateForm ? 'Close Form' : '+ Create New Workspace'}
        </button>
      </div>

      {/* Feedback Banner */}
      {feedback.text && (
        <div
          className={`px-4 py-3 rounded-xl text-xs font-semibold border flex items-center justify-between ${
            feedback.type === 'error'
              ? 'bg-rose-50 border-rose-200 text-rose-700'
              : 'bg-emerald-50 border-emerald-200 text-emerald-700'
          }`}
        >
          <span>{feedback.text}</span>
          <button
            onClick={() => setFeedback({ type: '', text: '' })}
            className="ml-4 font-bold opacity-70 hover:opacity-100"
          >
            ✕
          </button>
        </div>
      )}

      {/* Non-Firebase notice */}
      {!isFirebaseSession && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 text-xs text-amber-800">
          <strong>Local Mode:</strong> Workspaces created in this session are stored privately on this browser for your account. Sign in with Firebase Authentication (e.g. Google Sign-In) for cross-device real-time cloud collaboration.
        </div>
      )}

      {/* Create New Workspace Form */}
      {showCreateForm && !detailWorkspace && (
        <div className="bg-white rounded-2xl p-6 border border-stone-200 shadow-sm space-y-4">
          <h2 className="text-base font-bold text-slate-800">
            Create New Workspace
          </h2>
          <form onSubmit={handleCreateWorkspace} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                  Workspace Name *
                </label>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder={newType === 'personal' ? 'e.g. Study & Notes' : 'e.g. Development Team'}
                  className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#E44332]"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                  Description
                </label>
                <input
                  type="text"
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  placeholder="Optional goals or focus..."
                  className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#E44332]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                  Workspace Type *
                </label>
                <select
                  aria-label="Workspace Type"
                  value={newType}
                  onChange={(e) => setNewType(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl text-slate-900 font-semibold focus:outline-none focus:ring-2 focus:ring-[#E44332]"
                >
                  <option value="personal">Private (Personal)</option>
                  <option value="shared">Shared</option>
                </select>
              </div>
            </div>

            {newType === 'shared' && (
              <div className="pt-3 border-t border-stone-100 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600">
                    Add Members
                  </label>
                  <span className="text-[11px] font-semibold text-slate-500">
                    Admin: 1 / {MAX_SHARED_ADMINS} max · Members: {createNonAdminMembersCount} / {MAX_SHARED_MEMBERS} max
                  </span>
                </div>

                {/* Creator default role indicator */}
                <div className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between text-xs">
                  <span className="text-slate-700 font-medium">
                    <strong>You</strong> ({user?.email || user?.displayName || 'Creator'})
                  </span>
                  <div className="flex items-center space-x-2">
                    <span className="text-[11px] text-slate-500">
                      {hasInvitedAdmin ? 'Replaced as Member by assigned Admin' : 'Default Creator Role'}
                    </span>
                    <RoleBadge role={createCreatorRole} workspaceType="shared" />
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-2.5">
                  <input
                    type="email"
                    value={createInviteEmail}
                    onChange={(e) => setCreateInviteEmail(e.target.value)}
                    placeholder="member@gmail.com"
                    className="flex-1 px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#E44332]"
                  />
                  <select
                    aria-label="Member Role"
                    value={createInviteRole}
                    onChange={(e) => setCreateInviteRole(e.target.value)}
                    className="px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl text-slate-800 font-semibold"
                  >
                    <option value="member">Member</option>
                    <option value="admin" disabled={hasInvitedAdmin}>
                      Admin {hasInvitedAdmin ? '(Max 1 reached)' : '(Replaces creator as Member)'}
                    </option>
                  </select>
                  <button
                    type="button"
                    onClick={handleAddCreateInvitee}
                    className="px-4 py-2 bg-stone-100 hover:bg-stone-200 text-slate-700 text-xs font-bold rounded-xl border border-stone-200 transition shrink-0"
                  >
                    + Add Member
                  </button>
                </div>

                {createInviteList.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    {createInviteList.map((inv) => (
                      <div
                        key={inv.email}
                        className="flex items-center justify-between gap-2 bg-[#FFF0ED]/70 border border-[#E44332]/25 text-slate-800 text-xs font-semibold px-3 py-2 rounded-xl"
                      >
                        <span className="truncate">{inv.email}</span>
                        <div className="flex items-center space-x-2 shrink-0">
                          <select
                            value={inv.role}
                            onChange={(e) => handleCreateInviteeRoleChange(inv.email, e.target.value)}
                            className="px-2 py-1 text-[11px] bg-white border border-stone-200 rounded-lg text-slate-800 font-semibold"
                          >
                            <option value="member">Member</option>
                            <option value="admin">Admin</option>
                          </select>
                          <button
                            type="button"
                            onClick={() => handleRemoveCreateInvitee(inv.email)}
                            className="text-rose-600 font-bold hover:opacity-70 px-1"
                            title="Remove member"
                          >
                            ✕
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="flex justify-end space-x-2">
              <button
                type="button"
                onClick={() => {
                  resetCreateForm();
                  setShowCreateForm(false);
                }}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-stone-100"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busyAction === 'create'}
                className="px-5 py-2 bg-[#E44332] hover:bg-[#D33E31] disabled:opacity-60 text-white text-xs font-bold rounded-xl shadow-md shadow-[#E44332]/25 transition"
              >
                {busyAction === 'create' ? 'Creating...' : 'Create Workspace'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* OVERVIEW LIST vs WORKSPACE DETAILS VIEW */}
      {!detailWorkspace ? (
        <div className="space-y-6">
        <div className="bg-white rounded-2xl p-6 border border-stone-200 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-800">
              Your Workspaces ({workspaces.length})
            </h2>
            <span className="text-xs text-slate-400">
              Click a workspace to view details, rename, activate/deactivate, or delete
            </span>
          </div>

          {workspaces.length === 0 ? (
            <div className="p-8 rounded-xl bg-slate-50 border border-dashed border-stone-200 text-center space-y-3">
              <p className="text-xs text-slate-500">
                No workspaces currently available. Create a new workspace or restore your default Private Personal Workspace.
              </p>
              <div className="flex flex-wrap justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowCreateForm(true)}
                  className="px-4 py-2 bg-[#E44332] hover:bg-[#D33E31] text-white text-xs font-bold rounded-xl transition"
                >
                  + Create New Workspace
                </button>
                {personalDeleted && (
                  <button
                    type="button"
                    onClick={async () => {
                      await restorePersonalWorkspace();
                      showMessage('success', 'Personal Workspace restored.');
                    }}
                    className="px-4 py-2 bg-white hover:bg-stone-100 border border-stone-200 text-slate-700 text-xs font-bold rounded-xl transition"
                  >
                    Restore Personal Workspace
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {personalWorkspaces.map((pw) => {
                const deactivated = isWorkspaceDeactivated(pw.id);
                const isSelected = activeWorkspace?.id === pw.id && !deactivated;
                return (
                  <button
                    key={pw.id}
                    type="button"
                    onClick={() => handleOpenWorkspaceDetails(pw)}
                    className={`text-left p-4 rounded-xl border transition flex items-center justify-between ${
                      deactivated
                        ? 'border-stone-200 bg-slate-50/80 opacity-80 hover:border-slate-300'
                        : isSelected
                          ? 'border-[#E44332] bg-[#FFF0ED]/60 shadow-sm'
                          : 'border-stone-200 hover:bg-stone-50'
                    }`}
                  >
                    <div className="min-w-0 pr-3">
                      <div className="flex items-center space-x-2">
                        <span>🔒</span>
                        <span className="text-sm font-bold text-slate-900 truncate">
                          {pw.name}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5 truncate">
                        Personal · Private (only visible to you)
                      </p>
                    </div>
                    <div className="flex items-center space-x-2 shrink-0">
                      <RoleBadge role="owner" workspaceType="personal" />
                      {deactivated ? (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200">
                          Deactivated
                        </span>
                      ) : isSelected ? (
                        <span className="text-[10px] font-bold text-[#E44332]">Active</span>
                      ) : null}
                    </div>
                  </button>
                );
              })}

              {sharedWorkspaces.map((ws) => {
                const deactivated = isWorkspaceDeactivated(ws.id);
                const isActive = activeWorkspace?.id === ws.id && !deactivated;
                const totalPeople = ws.members?.length || ws.localMembers?.length || ws.memberIds?.length || 1;
                return (
                  <button
                    type="button"
                    key={ws.id}
                    onClick={() => handleOpenWorkspaceDetails(ws)}
                    className={`text-left p-4 rounded-xl border transition flex items-center justify-between gap-2 ${
                      deactivated
                        ? 'border-stone-200 bg-slate-50/80 opacity-80 hover:border-slate-300'
                        : isActive
                          ? 'border-[#E44332] bg-[#FFF0ED]/60 shadow-sm'
                          : 'border-stone-200 hover:bg-stone-50'
                    }`}
                  >
                    <div className="min-w-0 pr-2">
                      <div className="flex items-center space-x-2">
                        <span>👥</span>
                        <span className="text-sm font-bold text-slate-900 truncate">
                          {ws.name}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5 truncate">
                        {ws.description || `Shared · ${totalPeople} ${totalPeople === 1 ? 'person' : 'people'}`}
                      </p>
                    </div>
                    <div className="flex items-center space-x-2 shrink-0">
                      <RoleBadge
                        role={ws.ownerId === userKey ? 'admin' : 'member'}
                        workspaceType="shared"
                      />
                      <span className="text-[11px] font-semibold text-slate-500 bg-stone-100 px-2 py-0.5 rounded-md">
                        {totalPeople} 👥
                      </span>
                      {deactivated ? (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200">
                          Deactivated
                        </span>
                      ) : isActive ? (
                        <span className="text-[10px] font-bold text-[#E44332]">Active</span>
                      ) : null}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {sharedWorkspaces.length === 0 && workspaces.length > 0 && (
            <p className="text-xs text-slate-400 pt-1">
              You are not in any shared workspaces yet. Click "+ Create New Workspace" to create a Shared or additional Private Personal workspace.
            </p>
          )}
        </div>

        {/* Incoming Pending Invitations — visible below Your Workspaces */}
        <div className="space-y-4">
          {pendingInvitations.length > 0 && (
            <div className="bg-white rounded-2xl p-6 border border-[#E44332]/30 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-slate-800 flex items-center space-x-2">
                  <span>📩</span>
                  <span>Workspace Invitations</span>
                </h2>
                <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-[#FFF0ED] text-[#E44332]">
                  {pendingInvitations.length} pending
                </span>
              </div>

              <div className="space-y-3">
                {pendingInvitations.map((inv) => {
                  const inviterLabel = inv.invitedByName || inv.invitedByEmail || 'Workspace Admin';
                  return (
                    <div
                      key={inv.id}
                      className="p-4 rounded-xl bg-stone-50 border border-stone-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-slate-900">
                            {inv.workspaceName}
                          </span>
                          <RoleBadge role={inv.role} workspaceType="shared" />
                        </div>
                        <p className="text-xs text-slate-700 font-medium">
                          <strong>{inviterLabel}</strong> invites you to a shared workspace{' '}
                          <strong>"{inv.workspaceName}"</strong>
                          {inv.invitedByEmail ? ` (${inv.invitedByEmail})` : ''}.
                        </p>
                      </div>

                      <div className="flex items-center space-x-2 shrink-0">
                        <button
                          type="button"
                          disabled={Boolean(busyAction)}
                          onClick={() => handleAcceptInvite(inv)}
                          className="px-4 py-2 bg-[#E44332] hover:bg-[#D33E31] disabled:opacity-60 text-white text-xs font-bold rounded-xl transition"
                        >
                          {busyAction === `accept-${inv.id}` ? 'Accepting...' : 'Accept'}
                        </button>
                        <button
                          type="button"
                          disabled={Boolean(busyAction)}
                          onClick={() => handleDeclineInvite(inv)}
                          className="px-4 py-2 bg-white hover:bg-stone-100 border border-stone-200 text-slate-700 text-xs font-semibold rounded-xl transition"
                        >
                          {busyAction === `decline-${inv.id}` ? 'Denying...' : 'Deny'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
      ) : (
        /* WORKSPACE DETAILS VIEW */
        <div className="space-y-6">
          {/* Back + Workspace Summary Header Card */}
          <div className="bg-white rounded-2xl p-6 border border-stone-200 shadow-sm space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-stone-100">
              <button
                type="button"
                onClick={() => {
                  setDetailWorkspaceId(null);
                  setShowRenameForm(false);
                }}
                className="text-xs font-bold text-slate-600 hover:text-[#E44332] inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-stone-100 hover:bg-[#FFF0ED] transition"
              >
                <span>← Back to Workspaces</span>
              </button>

              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`text-[11px] font-bold px-2.5 py-1 rounded-full border ${
                    isDetailDeactivated
                      ? 'bg-amber-50 text-amber-800 border-amber-200'
                      : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  }`}
                >
                  {isDetailDeactivated ? 'Deactivated' : isDetailActiveSelected ? 'Active (In Use)' : 'Active'}
                </span>
                <RoleBadge
                  role={detailWorkspace.type === 'personal' ? 'owner' : isDetailAdmin ? 'admin' : activeRole}
                  workspaceType={detailWorkspace.type}
                />
              </div>
            </div>

            {isDetailDeactivated && (
              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <span>
                  {isDetailSelfDeactivated ? (
                    <>
                      <strong>Member Deactivated:</strong> Your access to this workspace has been deactivated by the Admin. Only the workspace Admin can reactivate you.
                    </>
                  ) : (
                    <>
                      <strong>Workspace Deactivated:</strong> This workspace exists in your list, but cannot be used until set to Active.
                    </>
                  )}
                </span>
                {isDetailAdmin && !isDetailSelfDeactivated && (
                  <button
                    type="button"
                    onClick={() => {
                      setWorkspaceActivation(detailWorkspace.id, true);
                      showMessage('success', `"${detailWorkspace.name}" is now Active.`);
                    }}
                    className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg transition shrink-0 self-start sm:self-center"
                  >
                    Set to Active
                  </button>
                )}
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center space-x-2.5">
                  <span className="text-2xl">{detailWorkspace.type === 'personal' ? '🔒' : '👥'}</span>
                  <h2 className="text-xl font-extrabold text-slate-900">
                    {detailWorkspace.name}
                  </h2>
                </div>
                <p className="text-xs text-slate-500">
                  {detailWorkspace.description || 'No description provided.'}
                </p>
              </div>

              {/* Action Buttons: Strictly Admin-only for Shared Workspaces */}
              {isDetailAdmin && (
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      if (isDetailDeactivated) {
                        setWorkspaceActivation(detailWorkspace.id, true);
                        showMessage('success', `"${detailWorkspace.name}" is now Active.`);
                      } else {
                        setConfirmDialog({
                          key: `deactivate-${detailWorkspace.id}`,
                          title: 'Deactivate Workspace?',
                          body: `Deactivating "${detailWorkspace.name}" keeps the workspace and its data saved, but it cannot be used until set back to Active.`,
                          confirmLabel: 'Deactivate',
                          onConfirm: () => setWorkspaceActivation(detailWorkspace.id, false),
                          successText: `"${detailWorkspace.name}" deactivated.`,
                        });
                      }
                    }}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition ${
                      isDetailDeactivated
                        ? 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-600'
                        : 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-200'
                    }`}
                  >
                    {isDetailDeactivated ? 'Activate Workspace' : 'Deactivate'}
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowRenameForm((prev) => !prev)}
                    className="px-3.5 py-2 rounded-xl bg-white hover:bg-stone-100 text-slate-700 border border-stone-200 text-xs font-bold transition"
                  >
                    {showRenameForm ? 'Cancel Rename' : 'Rename'}
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setConfirmDialog({
                        key: `delete-${detailWorkspace.id}`,
                        title: `Delete ${detailWorkspace.type === 'personal' ? 'Personal' : 'Shared'} Workspace?`,
                        body:
                          detailWorkspace.type === 'personal'
                            ? `This will permanently delete tasks and projects inside "${detailWorkspace.name}" and remove it from Your Workspaces.`
                            : `This will permanently delete "${detailWorkspace.name}" and all of its shared tasks for every member. This action cannot be undone.`,
                        confirmLabel: 'Delete Workspace',
                        onConfirm: () => removeWorkspace(detailWorkspace.id),
                        onAfterSuccess: () => setDetailWorkspaceId(null),
                        successText: `Workspace "${detailWorkspace.name}" deleted.`,
                      })
                    }
                    className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition"
                  >
                    Delete
                  </button>
                </div>
              )}
            </div>

            {/* Metadata Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
              <div className="p-3.5 rounded-xl bg-slate-50 border border-stone-200/70">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                  Created
                </span>
                <span className="text-xs font-bold text-slate-800 mt-1 block">
                  {formatCreatedDate(detailWorkspace.createdAt)}
                </span>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50 border border-stone-200/70">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                  Type & Privacy
                </span>
                <span className="text-xs font-bold text-slate-800 mt-1 block">
                  {detailWorkspace.type === 'personal'
                    ? 'Personal · Private'
                    : `Shared · ${detailNonAdminCount} Member${detailNonAdminCount === 1 ? '' : 's'} + 1 Admin`}
                </span>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50 border border-stone-200/70">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                  Status
                </span>
                <span
                  className={`text-xs font-bold mt-1 block ${
                    isDetailDeactivated ? 'text-amber-700' : 'text-emerald-700'
                  }`}
                >
                  {isDetailDeactivated ? 'Deactivated (Locked)' : 'Active'}
                </span>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50 border border-stone-200/70">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                  Workspace ID
                </span>
                <span className="text-[11px] font-mono font-semibold text-slate-700 mt-1 block truncate">
                  {detailWorkspace.id}
                </span>
              </div>
            </div>

            {detailWorkspace.type === 'personal' && (
              <div className="pt-2 space-y-2">
                <p className="text-xs text-slate-500">
                  Visibility: Strictly private to your authenticated account (<code className="font-mono text-[11px] bg-stone-100 px-1.5 py-0.5 rounded">{userKey}</code>). Other users cannot view or join this workspace.
                </p>
                {migrationStatus?.status === 'migrated' && migrationStatus.migratedCount > 0 && (
                  <p className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-2 rounded-xl">
                    ✓ Migrated {migrationStatus.migratedCount} existing local task(s) safely into your Personal Workspace.
                  </p>
                )}
              </div>
            )}

            {/* Inline Rename Form (Admin only) */}
            {showRenameForm && isDetailAdmin && (
              <form onSubmit={handleSaveSettings} className="pt-4 border-t border-stone-100 space-y-4">
                <h3 className="text-sm font-bold text-slate-800">
                  Rename Workspace
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                      Workspace Name *
                    </label>
                    <input
                      type="text"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#E44332]"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                      Description
                    </label>
                    <input
                      type="text"
                      value={editDesc}
                      onChange={(e) => setEditDesc(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#E44332]"
                    />
                  </div>
                </div>
                <div className="flex justify-end space-x-2">
                  <button
                    type="button"
                    onClick={() => setShowRenameForm(false)}
                    className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-stone-100"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={busyAction === 'settings'}
                    className="px-4 py-2 bg-[#E44332] hover:bg-[#D33E31] disabled:opacity-60 text-white text-xs font-bold rounded-xl transition"
                  >
                    {busyAction === 'settings' ? 'Saving...' : 'Save Name'}
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Shared Workspace Settings & Member Management */}
          {detailWorkspace.type === 'shared' && (
            <>
              {isDetailAdmin && (
                <div className="bg-white rounded-2xl p-6 border border-stone-200 shadow-sm space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-base font-bold text-slate-800">
                        Add Members
                      </h2>
                      <p className="text-xs text-slate-500">
                        Only the Admin can send invitations. Invited emails must Accept before joining (max {MAX_SHARED_ADMINS} Admin, {MAX_SHARED_MEMBERS} Members).
                      </p>
                    </div>
                    <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-slate-100 text-slate-700">
                      {detailUsedMembersSlots} / {MAX_SHARED_MEMBERS} Members
                    </span>
                  </div>

                  <form onSubmit={handleSendInvite} className="flex flex-col sm:flex-row gap-3">
                    <input
                      type="email"
                      value={inviteEmail}
                      onChange={(e) => setInviteEmail(e.target.value)}
                      placeholder="member@gmail.com"
                      disabled={detailUsedMembersSlots >= MAX_SHARED_MEMBERS}
                      className="flex-1 px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#E44332] disabled:opacity-60"
                      required
                    />
                    <button
                      type="submit"
                      disabled={busyAction === 'invite' || detailUsedMembersSlots >= MAX_SHARED_MEMBERS}
                      className="px-5 py-2.5 bg-[#E44332] hover:bg-[#D33E31] disabled:opacity-60 text-white text-xs font-bold rounded-xl shadow-md shadow-[#E44332]/25 transition shrink-0"
                    >
                      {busyAction === 'invite' ? 'Adding...' : 'Add Member'}
                    </button>
                  </form>

                  {workspaceInvitations.length > 0 && (
                    <div className="pt-3 border-t border-stone-100 space-y-2">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                        Pending Invitations ({workspaceInvitations.filter((i) => i.status === 'pending').length})
                      </h3>
                      <div className="space-y-2">
                        {workspaceInvitations.map((inv) => (
                          <div
                            key={inv.id}
                            className="p-3 rounded-xl bg-stone-50 border border-stone-200 flex items-center justify-between gap-3 text-xs"
                          >
                            <div className="min-w-0">
                              <span className="font-semibold text-slate-800 truncate block">
                                {inv.invitedEmail}
                              </span>
                              <span className="text-[11px] text-slate-500">
                                Role: {inv.role} • Status: <strong className="capitalize">{inv.status}</strong>
                              </span>
                            </div>
                            {inv.status === 'pending' && (
                              <button
                                onClick={() =>
                                  setConfirmDialog({
                                    key: `revoke-${inv.id}`,
                                    title: 'Cancel Invitation?',
                                    body: `Revoke the pending invitation for ${inv.invitedEmail}?`,
                                    confirmLabel: 'Cancel Invitation',
                                    onConfirm: () => revokeInvitation(inv),
                                    successText: 'Invitation cancelled.',
                                  })
                                }
                                className="px-3 py-1.5 rounded-lg bg-white border border-stone-200 text-rose-600 hover:bg-rose-50 font-semibold transition shrink-0"
                              >
                                Cancel
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="bg-white rounded-2xl p-6 border border-stone-200 shadow-sm space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-bold text-slate-800">
                      Workspace Members ({detailMembers.length} Total)
                    </h2>
                    <p className="text-xs text-slate-400">
                      1 Admin · {detailNonAdminCount} / {MAX_SHARED_MEMBERS} Members
                    </p>
                  </div>
                  <span className="text-xs text-slate-400">
                    {isDetailAdmin
                      ? 'Admin controls enabled (change Admin, activate/deactivate members)'
                      : 'Only Admin can change roles, activate/deactivate members, or edit settings'}
                  </span>
                </div>

                <div className="divide-y divide-stone-100">
                  {detailMembers.map((member) => {
                    const isSelf = member.uid === userKey;
                    const isMemberAdmin =
                      member.uid === detailWorkspace.ownerId || member.role === 'owner';
                    const memberDeactivated = member.status === 'deactivated';

                    return (
                      <div
                        key={member.uid}
                        className="py-3.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="flex items-center space-x-3 min-w-0">
                          <MemberAvatar member={member} />
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-sm font-bold text-slate-800 truncate">
                                {member.displayName || 'User'}
                              </span>
                              {isSelf && (
                                <span className="text-[10px] font-semibold text-slate-400">(You)</span>
                              )}
                              <RoleBadge
                                role={isMemberAdmin ? 'admin' : 'member'}
                                workspaceType="shared"
                              />
                              <MemberStatusBadge status={member.status || 'active'} />
                            </div>
                            <span className="text-xs text-slate-500 truncate block">
                              {member.email}
                            </span>
                          </div>
                        </div>

                        {isDetailAdmin && !isMemberAdmin && (
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              disabled={busyAction === `member-status-${member.uid}`}
                              onClick={() => handleToggleMemberActive(member)}
                              className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition ${
                                memberDeactivated
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                                  : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
                              }`}
                            >
                              {memberDeactivated ? 'Activate Member' : 'Deactivate Member'}
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                setConfirmDialog({
                                  key: `transfer-${member.uid}`,
                                  title: 'Assign New Workspace Admin?',
                                  body: `Make ${member.displayName || member.email} the Admin of "${detailWorkspace.name}"? You will immediately become a regular Member (maximum 1 Admin allowed).`,
                                  confirmLabel: 'Make Admin',
                                  onConfirm: () => transferOwnership(member.uid),
                                  successText: `${member.displayName || member.email} is now the Admin. Your role changed to Member.`,
                                })
                              }
                              className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#FFF0ED] text-[#E44332] border border-[#E44332]/30 hover:bg-[#ffe1da] transition"
                            >
                              Make Admin
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                setConfirmDialog({
                                  key: `kick-${member.uid}`,
                                  title: 'Remove Member?',
                                  body: `Immediately remove ${member.displayName || member.email} from "${detailWorkspace.name}"?`,
                                  confirmLabel: 'Remove',
                                  onConfirm: () => kickMember(member.uid),
                                  successText: 'Member removed from workspace.',
                                })
                              }
                              className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-rose-50 text-rose-600 border border-rose-200 hover:bg-rose-100 transition"
                            >
                              Remove
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {!isDetailAdmin && (
                <div className="bg-white rounded-2xl p-6 border border-rose-200 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <span className="text-sm font-bold text-slate-800 block">
                      Leave Shared Workspace
                    </span>
                    <span className="text-xs text-slate-500">
                      You will lose access to all tasks and projects in "{detailWorkspace.name}".
                    </span>
                  </div>
                  <button
                    onClick={() =>
                      setConfirmDialog({
                        key: `leave-${detailWorkspace.id}`,
                        title: 'Leave Workspace?',
                        body: `Are you sure you want to leave "${detailWorkspace.name}"? You will need a new invitation to rejoin.`,
                        confirmLabel: 'Leave Workspace',
                        onConfirm: () => leaveWorkspace(detailWorkspace.id),
                        onAfterSuccess: () => setDetailWorkspaceId(null),
                        successText: 'You left the shared workspace.',
                      })
                    }
                    className="px-4 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 text-xs font-bold transition shrink-0"
                  >
                    Leave Workspace
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* Confirmation Modal */}
      {confirmDialog && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-stone-200 p-6 max-w-md w-full space-y-4">
            <h3 className="text-lg font-bold text-slate-900">
              {confirmDialog.title}
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              {confirmDialog.body}
            </p>
            <div className="flex justify-end space-x-2 pt-2">
              <button
                onClick={() => setConfirmDialog(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-stone-100"
              >
                Cancel
              </button>
              <button
                onClick={runConfirmedAction}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition"
              >
                {confirmDialog.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default WorkspaceManager;

import { formatAccountTimestamp } from './profileUtils';

const WorkspaceInformationCard = ({
  activeWorkspace,
  activeRole,
  members = [],
  isActiveWorkspaceDeactivated = false,
  onOpenWorkspaces,
}) => {
  const isShared = activeWorkspace?.type === 'shared';
  const createdDate = formatAccountTimestamp(activeWorkspace?.createdAt);
  const canViewMemberDetails = Boolean(
    activeWorkspace && isShared && !isActiveWorkspaceDeactivated
  );

  const memberCount = Array.isArray(members) && members.length > 0
    ? members.length
    : activeWorkspace?.memberIds?.length || 1;
  const roleLabel =
    activeWorkspace?.type === 'personal'
      ? 'Owner (Private)'
      : activeRole === 'owner'
        ? 'Admin'
        : 'Member';

  return (
    <section
      aria-label="Workspace Information"
      className="bg-white rounded-2xl border border-[#E7EAF1] p-6 shadow-sm flex flex-col justify-between space-y-5"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-[#17233D]">Workspace Information</h2>
          <p className="text-xs text-[#7D8AA3] mt-0.5">
            Details scoped strictly to your currently active workspace.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenWorkspaces}
          className="px-3.5 py-1.5 rounded-xl bg-[#FFF0ED] hover:bg-[#FFE1DF] text-[#E84535] border border-[#E84535]/25 text-xs font-bold transition shrink-0"
        >
          Manage Workspaces
        </button>
      </div>

      {!activeWorkspace ? (
        <div className="p-5 rounded-xl bg-[#F7F8FC] border border-dashed border-[#E7EAF1] text-center space-y-2">
          <p className="text-xs text-[#7D8AA3]">
            No active workspace is currently selected.
          </p>
          <button
            type="button"
            onClick={onOpenWorkspaces}
            className="px-4 py-2 rounded-xl bg-[#E84535] text-white text-xs font-bold"
          >
            Select or Create Workspace
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-[#F7F8FC] border border-[#E7EAF1] flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-lg">{isShared ? '👥' : '🔒'}</span>
                <span className="text-sm font-bold text-[#17233D] truncate">
                  {activeWorkspace.name}
                </span>
              </div>
              <p className="text-xs text-[#7D8AA3] mt-1 leading-relaxed">
                {activeWorkspace.description || 'No description added for this workspace.'}
              </p>
            </div>
            <span
              className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold shrink-0 border ${
                isActiveWorkspaceDeactivated
                  ? 'bg-amber-50 text-amber-800 border-amber-200'
                  : isShared
                    ? 'bg-[#FFF0ED] text-[#E84535] border-[#E84535]/25'
                    : 'bg-[#F3F5F9] text-[#17233D] border-[#E7EAF1]'
              }`}
            >
              {isActiveWorkspaceDeactivated ? 'Deactivated' : isShared ? 'Shared' : 'Personal'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-3.5 rounded-xl bg-[#F7F8FC] border border-[#E7EAF1]">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#7D8AA3] block">
                Your Role
              </span>
              <span className="text-xs font-bold text-[#17233D] block mt-1">{roleLabel}</span>
            </div>

            <div className="p-3.5 rounded-xl bg-[#F7F8FC] border border-[#E7EAF1]">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#7D8AA3] block">
                {isShared ? 'Collaborators' : 'Privacy'}
              </span>
              <span className="text-xs font-bold text-[#17233D] block mt-1">
                {!isShared
                  ? 'Private to you'
                  : canViewMemberDetails
                    ? `${memberCount} member${memberCount === 1 ? '' : 's'}`
                    : 'Restricted (deactivated)'}
              </span>
            </div>

            <div className="p-3.5 rounded-xl bg-[#F7F8FC] border border-[#E7EAF1]">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#7D8AA3] block">
                Created
              </span>
              <span className="text-xs font-bold text-[#17233D] block mt-1">
                {createdDate || 'Active workspace'}
              </span>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};

export default WorkspaceInformationCard;

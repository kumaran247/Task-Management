import { useState, useMemo } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import { computeWorkspaceAnalytics } from '../../services/analyticsService';
import ProfileHeader from './ProfileHeader';
import ProfileOverviewCard from './ProfileOverviewCard';
import ProductivityStats from './ProductivityStats';
import PersonalInformationCard from './PersonalInformationCard';
import AccountSecurityCard from './AccountSecurityCard';
import WorkspaceInformationCard from './WorkspaceInformationCard';
import PreferencesCard from './PreferencesCard';
import AccountActionsCard from './AccountActionsCard';
import EditProfileModal from './EditProfileModal';

const ProfileSettingsView = ({ projectCount = 0, onNavigateTab }) => {
  const {
    user,
    preferences,
    updateProfileDetails,
    updatePreferences,
    requestPasswordReset,
    logout,
  } = useAuth();

  const {
    workspaces,
    activeWorkspace,
    activeRole,
    members,
    tasks,
    isActiveWorkspaceDeactivated,
    isWorkspaceDeactivated,
  } = useWorkspace();

  const [showEditModal, setShowEditModal] = useState(false);
  const [showSignOutConfirm, setShowSignOutConfirm] = useState(false);
  const [statusBanner, setStatusBanner] = useState({ type: '', text: '' });

  // Derive workspace productivity metrics using the shared deterministic analytics engine
  const analytics = useMemo(
    () =>
      computeWorkspaceAnalytics({
        tasks,
        activeWorkspace,
        datePreset: 'all',
      }),
    [tasks, activeWorkspace]
  );

  const completedCount = analytics.kpis.completed.value;
  const activeCount = analytics.kpis.inProgress.value + analytics.kpis.pending.value;
  const totalCount = analytics.kpis.total.value;
  const productivityPercent = analytics.kpis.completionRate.value;
  const productivityFormatted = analytics.kpis.completionRate.formatted;

  const handleSaveProfile = async (payload) => {
    await updateProfileDetails(payload);
    setStatusBanner({
      type: 'success',
      text: 'Profile updated successfully.',
    });
  };

  return (
    <div className="bg-[#F7F8FC] -m-4 sm:-m-6 lg:-m-8 p-4 sm:p-6 lg:p-8 min-h-[calc(100vh-4rem)]">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Section A: Header */}
        <ProfileHeader
          workspaceName={activeWorkspace?.name}
          onBackToDashboard={() => onNavigateTab && onNavigateTab('dashboard')}
        />

        {/* Inline Status Notification Banner */}
        {statusBanner.text && (
          <div
            role="status"
            className={`px-4 py-3 rounded-xl text-xs font-semibold border flex items-center justify-between ${
              statusBanner.type === 'error'
                ? 'bg-rose-50 border-rose-200 text-rose-700'
                : 'bg-emerald-50 border-emerald-200 text-emerald-700'
            }`}
          >
            <span>{statusBanner.text}</span>
            <button
              type="button"
              onClick={() => setStatusBanner({ type: '', text: '' })}
              aria-label="Dismiss notification"
              className="ml-4 font-bold opacity-70 hover:opacity-100"
            >
              ✕
            </button>
          </div>
        )}

        {/* Section B: Premium Profile Overview */}
        <ProfileOverviewCard
          user={user}
          productivityFormatted={productivityFormatted}
          totalTasks={totalCount}
          onEditProfile={() => setShowEditModal(true)}
        />

        {/* Section C: Productivity Overview */}
        <ProductivityStats
          completedCount={completedCount}
          activeCount={activeCount}
          totalCount={totalCount}
          projectCount={projectCount}
          productivityPercent={productivityPercent}
          productivityFormatted={productivityFormatted}
          workspaceName={activeWorkspace?.name}
        />

        {/* Sections D & E: Personal Information + Account & Security */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <PersonalInformationCard
            user={user}
            onEditProfile={() => setShowEditModal(true)}
          />
          <AccountSecurityCard
            user={user}
            onRequestPasswordReset={requestPasswordReset}
            onRequestSignOut={() => setShowSignOutConfirm(true)}
          />
        </div>

        {/* Sections F & G: Workspace Information + Preferences */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <WorkspaceInformationCard
            activeWorkspace={activeWorkspace}
            activeRole={activeRole}
            members={members}
            isActiveWorkspaceDeactivated={isActiveWorkspaceDeactivated}
            onOpenWorkspaces={() => onNavigateTab && onNavigateTab('workspaces')}
          />
          <PreferencesCard
            preferences={preferences}
            workspaces={workspaces}
            isWorkspaceDeactivated={isWorkspaceDeactivated}
            onUpdatePreferences={updatePreferences}
          />
        </div>

        {/* Section H: Account Actions */}
        <AccountActionsCard
          onSignOut={logout}
          showConfirmModal={showSignOutConfirm}
          setShowConfirmModal={setShowSignOutConfirm}
        />
      </div>

      <EditProfileModal
        isOpen={showEditModal}
        user={user}
        onClose={() => setShowEditModal(false)}
        onSave={handleSaveProfile}
      />
    </div>
  );
};

export default ProfileSettingsView;

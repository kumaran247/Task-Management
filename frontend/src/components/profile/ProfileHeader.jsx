const ProfileHeader = ({ workspaceName, onBackToDashboard }) => {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
      <div className="space-y-1.5">
        <nav aria-label="Breadcrumb" className="flex items-center space-x-2 text-xs text-[#7D8AA3] font-medium">
          <button
            type="button"
            onClick={onBackToDashboard}
            className="hover:text-[#E84535] transition"
          >
            {workspaceName || 'Workspace'}
          </button>
          <span>/</span>
          <span className="text-[#17233D] font-semibold">My Profile</span>
        </nav>

        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#17233D]">
          My Profile
        </h1>
        <p className="text-sm text-[#7D8AA3]">
          Manage your personal information, productivity overview, and workspace preferences.
        </p>
      </div>
    </div>
  );
};

export default ProfileHeader;

import ProfileAvatar from './ProfileAvatar';
import {
  computeProfileCompletion,
  getDisplayName,
  getProviderMeta,
} from './profileUtils';

const ProfileOverviewCard = ({ user, productivityFormatted, totalTasks, onEditProfile }) => {
  const displayName = getDisplayName(user);
  const email = user?.email || 'No email linked';
  const providerMeta = getProviderMeta(user?.provider);
  const completion = computeProfileCompletion(user);

  return (
    <section
      aria-label="Profile overview"
      className="bg-white rounded-2xl border border-[#E7EAF1] shadow-sm overflow-hidden"
    >
      {/* Subtle TaskFlow Gradient Accent Banner */}
      <div className="h-24 sm:h-28 bg-gradient-to-r from-[#E84535] via-[#F25F3A] to-[#FF8A3D] relative">
        <div
          className="absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              'radial-gradient(circle at 20% 50%, rgba(255,255,255,0.45), transparent 55%), radial-gradient(circle at 85% 25%, rgba(255,255,255,0.3), transparent 45%)',
          }}
        />
      </div>

      <div className="px-5 sm:px-7 pb-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 -mt-10 sm:-mt-12 relative z-10">
          <div className="flex flex-col sm:flex-row sm:items-end gap-4 min-w-0">
            <ProfileAvatar
              user={user}
              sizeClass="w-20 h-20 sm:w-24 sm:h-24 text-2xl sm:text-3xl"
              ringClass="ring-4 ring-white shadow-lg"
            />

            <div className="pt-1 sm:pb-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl sm:text-2xl font-bold text-[#17233D] truncate">
                  {displayName}
                </h2>
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#F3F5F9] text-[#17233D] border border-[#E7EAF1]">
                  {providerMeta.badge}
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  Active Account
                </span>
              </div>

              <p className="text-sm text-[#7D8AA3] truncate mt-0.5">{email}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onEditProfile}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#E84535] hover:bg-[#D53829] active:scale-[0.99] text-white text-xs sm:text-sm font-semibold shadow-sm shadow-[#E84535]/20 transition"
            >
              <span>Edit Profile</span>
            </button>
          </div>
        </div>

        {/* Highlights Strip: Productivity Score + Real Profile Completeness */}
        <div className="mt-6 pt-5 border-t border-[#E7EAF1] grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="flex items-center justify-between p-3.5 rounded-xl bg-[#F3F5F9]/75 border border-[#E7EAF1]">
            <div>
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#7D8AA3] block">
                Workspace Productivity Score
              </span>
              <span className="text-xs text-[#7D8AA3]">
                {totalTasks > 0
                  ? `Completion rate across ${totalTasks} workspace task${totalTasks === 1 ? '' : 's'}`
                  : 'Create tasks to measure completion rate'}
              </span>
            </div>
            <div className="px-3 py-1.5 rounded-xl bg-white border border-[#E7EAF1] text-sm font-extrabold text-[#E84535] shrink-0">
              {productivityFormatted}
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-[#F3F5F9]/75 border border-[#E7EAF1] space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold uppercase tracking-wider text-[11px] text-[#7D8AA3]">
                Profile Completeness
              </span>
              <span className="font-bold text-[#17233D]">
                {completion.completedCount}/{completion.totalCount} fields ({completion.percentage}%)
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-[#E7EAF1] overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#E84535] to-[#FF8A3D] transition-all duration-300"
                style={{ width: `${completion.percentage}%` }}
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default ProfileOverviewCard;

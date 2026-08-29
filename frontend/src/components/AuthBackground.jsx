import { useTheme } from '../context/ThemeContext';

const AuthBackground = () => {
  const { isDark } = useTheme();

  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none z-0">
      {/* 1. Base Gradient Canvas */}
      <div className="absolute inset-0 bg-gradient-to-b from-[#FFFDF9] via-[#FFF9F2] to-[#FFF3E8] dark:from-[#080B11] dark:via-[#0D121F] dark:to-[#090D16] transition-colors duration-500" />

      {/* 2. Ambient Top Radial Glows */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[900px] h-[400px] bg-gradient-to-b from-[#E44332]/10 via-amber-500/8 to-transparent blur-[140px] rounded-full pointer-events-none" />
      <div className="absolute top-1/4 -left-20 w-[420px] h-[420px] bg-[#E44332]/8 dark:bg-[#E44332]/15 blur-[150px] rounded-full pointer-events-none" />
      <div className="absolute top-1/4 -right-20 w-[420px] h-[420px] bg-amber-500/8 dark:bg-amber-500/15 blur-[150px] rounded-full pointer-events-none" />

      {/* 3. Subtle Clean Grid Pattern */}
      <svg
        className="absolute inset-0 w-full h-full opacity-[0.035] dark:opacity-[0.05]"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <pattern id="auth-enhanced-grid" width="36" height="36" patternUnits="userSpaceOnUse">
            <path d="M 36 0 L 0 0 0 36" fill="none" stroke="currentColor" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#auth-enhanced-grid)" />
      </svg>

      {/* 4. Left Flanking Illustration: Enhanced Isometric Kanban & Team Collaboration Diagrams */}
      <div className="hidden lg:block absolute bottom-0 left-0 w-[420px] xl:w-[500px] h-[440px] xl:h-[500px] opacity-95 dark:opacity-85 transition-all duration-300">
        <svg
          viewBox="0 0 500 500"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="w-full h-full drop-shadow-2xl"
        >
          {/* Isometric Base Pedestal */}
          <polygon
            points="30,410 250,475 470,410 250,345"
            fill={isDark ? '#111827' : '#FFEBE5'}
            stroke={isDark ? '#1F2937' : '#FED7AA'}
            strokeWidth="2.5"
          />
          <polygon
            points="30,410 250,475 250,490 30,425"
            fill={isDark ? '#0A0F1D' : '#FDBA74'}
          />
          <polygon
            points="250,475 470,410 470,425 250,490"
            fill={isDark ? '#060A14' : '#FB923C'}
          />

          {/* Stepped Workflow Platform */}
          <polygon
            points="70,365 230,415 390,365 230,315"
            fill={isDark ? '#1E293B' : '#FFFFFF'}
            stroke={isDark ? '#334155' : '#E2E8F0'}
            strokeWidth="2"
          />

          {/* Isometric Kanban Board Screen */}
          <g transform="translate(80, 150)">
            {/* Board Shadow */}
            <rect x="8" y="8" width="180" height="135" rx="10" fill="#000000" fillOpacity="0.08" />
            {/* Board Frame */}
            <rect
              x="0"
              y="0"
              width="180"
              height="135"
              rx="10"
              fill={isDark ? '#0F172A' : '#FFFFFF'}
              stroke={isDark ? '#334155' : '#CBD5E1'}
              strokeWidth="2"
            />
            {/* Board Top Header */}
            <rect x="0" y="0" width="180" height="26" rx="10" fill={isDark ? '#1E293B' : '#F8FAFC'} />
            <circle cx="14" cy="13" r="3.5" fill="#EF4444" />
            <circle cx="25" cy="13" r="3.5" fill="#F59E0B" />
            <circle cx="36" cy="13" r="3.5" fill="#10B981" />
            <rect x="52" y="10" width="60" height="7" rx="3.5" fill={isDark ? '#475569' : '#CBD5E1'} />

            {/* Column 1: To Do */}
            <rect x="10" y="34" width="48" height="90" rx="5" fill={isDark ? '#1E293B' : '#F8FAFC'} stroke={isDark ? '#334155' : '#E2E8F0'} strokeWidth="1" />
            <rect x="15" y="40" width="38" height="22" rx="4" fill="#E44332" fillOpacity="0.9" />
            <rect x="15" y="67" width="38" height="16" rx="4" fill={isDark ? '#334155' : '#FFFFFF'} stroke={isDark ? '#475569' : '#E2E8F0'} strokeWidth="1" />
            <rect x="15" y="88" width="38" height="16" rx="4" fill={isDark ? '#334155' : '#FFFFFF'} stroke={isDark ? '#475569' : '#E2E8F0'} strokeWidth="1" />

            {/* Column 2: In Progress */}
            <rect x="66" y="34" width="48" height="90" rx="5" fill={isDark ? '#1E293B' : '#F8FAFC'} stroke={isDark ? '#334155' : '#E2E8F0'} strokeWidth="1" />
            <rect x="71" y="40" width="38" height="28" rx="4" fill="#F59E0B" fillOpacity="0.9" />
            <rect x="71" y="73" width="38" height="18" rx="4" fill={isDark ? '#334155' : '#FFFFFF'} stroke={isDark ? '#475569' : '#E2E8F0'} strokeWidth="1" />

            {/* Column 3: Done */}
            <rect x="122" y="34" width="48" height="90" rx="5" fill={isDark ? '#1E293B' : '#F8FAFC'} stroke={isDark ? '#334155' : '#E2E8F0'} strokeWidth="1" />
            <rect x="127" y="40" width="38" height="22" rx="4" fill="#10B981" fillOpacity="0.9" />
            <rect x="127" y="67" width="38" height="22" rx="4" fill="#10B981" fillOpacity="0.7" />
          </g>

          {/* Floating Velocity Analytics Widget */}
          <g transform="translate(280, 185)">
            <rect x="6" y="6" width="130" height="95" rx="10" fill="#000000" fillOpacity="0.08" />
            <rect
              x="0"
              y="0"
              width="130"
              height="95"
              rx="10"
              fill={isDark ? '#0F172A' : '#FFFFFF'}
              stroke={isDark ? '#334155' : '#CBD5E1'}
              strokeWidth="2"
            />
            {/* Header */}
            <text x="14" y="22" fill={isDark ? '#94A3B8' : '#64748B'} fontSize="10" fontWeight="bold">SPRINT VELOCITY</text>
            {/* Donut Chart */}
            <circle cx="45" cy="58" r="24" stroke={isDark ? '#1E293B' : '#F1F5F9'} strokeWidth="7" fill="none" />
            <circle
              cx="45"
              cy="58"
              r="24"
              stroke="#E44332"
              strokeWidth="7"
              strokeDasharray="115 150"
              strokeLinecap="round"
              fill="none"
            />
            <text x="36" y="62" fill={isDark ? '#FFFFFF' : '#1E293B'} fontSize="11" fontWeight="bold">88%</text>

            {/* Metric Bars */}
            <rect x="80" y="38" width="38" height="6" rx="3" fill="#E44332" />
            <rect x="80" y="50" width="28" height="6" rx="3" fill="#F59E0B" />
            <rect x="80" y="62" width="34" height="6" rx="3" fill="#10B981" />
            <rect x="80" y="74" width="20" height="6" rx="3" fill="#3B82F6" />
          </g>

          {/* Floating Sticky Note 1 */}
          <g transform="translate(60, 110) rotate(-10)">
            <rect x="0" y="0" width="55" height="50" rx="4" fill="#FEF08A" stroke="#FDE047" strokeWidth="1.5" className="drop-shadow-md" />
            <line x1="8" y1="12" x2="40" y2="12" stroke="#CA8A04" strokeWidth="2.5" strokeLinecap="round" />
            <line x1="8" y1="20" x2="47" y2="20" stroke="#EAB308" strokeWidth="2" strokeLinecap="round" />
            <line x1="8" y1="28" x2="35" y2="28" stroke="#EAB308" strokeWidth="2" strokeLinecap="round" />
          </g>

          {/* Character 1 (Developer Pointing at Board) */}
          <g transform="translate(50, 285)">
            {/* Head */}
            <circle cx="20" cy="14" r="10" fill="#FBBF24" />
            {/* Hair */}
            <path d="M10 14 C10 6 30 6 30 14 Z" fill="#78350F" />
            {/* Torso */}
            <path d="M8 46 C8 28 32 28 32 46 Z" fill="#E44332" />
            {/* Legs */}
            <rect x="12" y="46" width="6" height="24" rx="3" fill="#1E293B" />
            <rect x="22" y="46" width="6" height="24" rx="3" fill="#1E293B" />
            {/* Pointing Arm */}
            <path d="M28 32 L48 20" stroke="#FBBF24" strokeWidth="5" strokeLinecap="round" />
          </g>

          {/* Character 2 (Collaborator with Checklist) */}
          <g transform="translate(390, 275)">
            <circle cx="20" cy="14" r="10" fill="#FBBF24" />
            <path d="M10 14 C10 6 30 6 30 14 Z" fill="#1E293B" />
            <path d="M8 46 C8 28 32 28 32 46 Z" fill="#3B82F6" />
            <rect x="12" y="46" width="6" height="26" rx="3" fill="#1E293B" />
            <rect x="22" y="46" width="6" height="26" rx="3" fill="#1E293B" />
            {/* Holding Document */}
            <rect x="-8" y="28" width="18" height="24" rx="3" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.5" />
            <line x1="-4" y1="34" x2="5" y2="34" stroke="#E44332" strokeWidth="2.5" />
            <line x1="-4" y1="40" x2="3" y2="40" stroke="#94A3B8" strokeWidth="2" />
            <line x1="-4" y1="46" x2="1" y2="46" stroke="#94A3B8" strokeWidth="2" />
          </g>
        </svg>
      </div>

      {/* 5. Right Flanking Illustration: Enhanced Task Documents, Pencil & Calendar Widgets */}
      <div className="hidden lg:block absolute bottom-0 right-0 w-[420px] xl:w-[500px] h-[440px] xl:h-[500px] opacity-95 dark:opacity-85 transition-all duration-300">
        <svg
          viewBox="0 0 500 500"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="w-full h-full drop-shadow-2xl"
        >
          {/* Isometric Base Pedestal Right */}
          <polygon
            points="30,410 250,475 470,410 250,345"
            fill={isDark ? '#111827' : '#E0F2FE'}
            stroke={isDark ? '#1F2937' : '#BAE6FD'}
            strokeWidth="2.5"
          />
          <polygon
            points="30,410 250,475 250,490 30,425"
            fill={isDark ? '#0A0F1D' : '#BAE6FD'}
          />
          <polygon
            points="250,475 470,410 470,425 250,490"
            fill={isDark ? '#060A14' : '#7DD3FC'}
          />

          {/* Floating Calendar Milestone Card */}
          <g transform="translate(40, 160)">
            <rect x="6" y="6" width="90" height="90" rx="10" fill="#000000" fillOpacity="0.08" />
            <rect
              x="0"
              y="0"
              width="90"
              height="90"
              rx="10"
              fill={isDark ? '#0F172A' : '#FFFFFF'}
              stroke={isDark ? '#334155' : '#CBD5E1'}
              strokeWidth="2"
            />
            <rect x="0" y="0" width="90" height="24" rx="10" fill="#E44332" />
            <text x="45" y="16" textAnchor="middle" fill="#FFFFFF" fontSize="9.5" fontWeight="bold" fontFamily="system-ui, -apple-system, sans-serif">OCTOBER</text>
            <text x="45" y="55" textAnchor="middle" fill={isDark ? '#FFFFFF' : '#1E293B'} fontSize="24" fontWeight="extrabold" fontFamily="system-ui, -apple-system, sans-serif">26</text>
            <rect x="12" y="68" width="66" height="14" rx="4" fill="#DCFCE7" />
            <text x="45" y="78.5" textAnchor="middle" fill="#16A34A" fontSize="8" fontWeight="bold" fontFamily="system-ui, -apple-system, sans-serif">4 DELIVERED</text>
          </g>

          {/* Large Task Specification Sheet */}
          <g transform="translate(150, 90)">
            {/* Sheet Shadow */}
            <polygon points="14,14 194,14 228,48 228,298 14,298" fill="#000000" fillOpacity="0.09" />
            {/* Main Sheet */}
            <path
              d="M0 0 H180 L215 35 V285 H0 Z"
              fill={isDark ? '#0F172A' : '#FFFFFF'}
              stroke={isDark ? '#334155' : '#CBD5E1'}
              strokeWidth="2"
            />
            {/* Folded Corner */}
            <polygon
              points="180,0 180,35 215,35"
              fill={isDark ? '#1E293B' : '#F1F5F9'}
              stroke={isDark ? '#334155' : '#CBD5E1'}
              strokeWidth="1.5"
            />

            {/* Document Header Bar */}
            <rect x="22" y="26" width="110" height="14" rx="5" fill="#E44332" />
            <rect x="22" y="48" width="70" height="7" rx="3.5" fill={isDark ? '#475569' : '#CBD5E1'} />

            {/* Checklist items */}
            {/* Item 1 - Completed */}
            <circle cx="32" cy="80" r="9" fill="#10B981" />
            <path d="M28 80 L31 83 L36 77" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" />
            <rect x="50" y="76" width="125" height="9" rx="4.5" fill={isDark ? '#334155' : '#E2E8F0'} />

            {/* Item 2 - Completed */}
            <circle cx="32" cy="114" r="9" fill="#10B981" />
            <path d="M28 114 L31 117 L36 111" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" />
            <rect x="50" y="110" width="100" height="9" rx="4.5" fill={isDark ? '#334155' : '#E2E8F0'} />

            {/* Item 3 - In Progress */}
            <circle cx="32" cy="148" r="9" fill="#F59E0B" />
            <rect x="28" y="147" width="8" height="2.5" rx="1" fill="#FFFFFF" />
            <rect x="50" y="144" width="135" height="9" rx="4.5" fill={isDark ? '#334155' : '#E2E8F0'} />

            {/* Item 4 - Todo */}
            <circle cx="32" cy="182" r="9" fill="none" stroke={isDark ? '#475569' : '#CBD5E1'} strokeWidth="2.5" />
            <rect x="50" y="178" width="90" height="9" rx="4.5" fill={isDark ? '#334155' : '#E2E8F0'} />

            {/* Priority Matrix Badges */}
            <rect x="18" y="220" width="82" height="24" rx="6" fill="#FEE2E2" stroke="#FECACA" strokeWidth="1" />
            <text
              x="59"
              y="235.5"
              textAnchor="middle"
              fill="#DC2626"
              fontSize="8.5"
              fontWeight="bold"
              fontFamily="system-ui, -apple-system, sans-serif"
            >
              🔥 HIGH PRIO
            </text>

            <rect x="108" y="220" width="82" height="24" rx="6" fill="#FEF3C7" stroke="#FDE68A" strokeWidth="1" />
            <text
              x="149"
              y="235.5"
              textAnchor="middle"
              fill="#D97706"
              fontSize="8.5"
              fontWeight="bold"
              fontFamily="system-ui, -apple-system, sans-serif"
            >
              ⚡ SPRINT Q3
            </text>
          </g>

          {/* Giant Precision Stylized Pencil */}
          <g transform="translate(75, 190) rotate(-35)">
            <polygon points="0,0 24,0 24,145 0,145" fill="#F59E0B" />
            <polygon points="7,0 17,0 17,145 7,145" fill="#FBBF24" />
            <polygon points="0,145 24,145 12,175" fill="#FED7AA" />
            <polygon points="8,166 16,166 12,175" fill="#1E293B" />
            <rect x="0" y="-20" width="24" height="20" rx="3" fill="#E44332" />
            <rect x="0" y="-4" width="24" height="5" fill="#94A3B8" />
          </g>

          {/* Character 3 (Guiding Pencil) */}
          <g transform="translate(120, 290)">
            <circle cx="20" cy="14" r="10" fill="#FBBF24" />
            <path d="M10 14 C10 6 30 6 30 14 Z" fill="#0D9488" />
            <path d="M8 46 C8 28 32 28 32 46 Z" fill="#0D9488" />
            <rect x="12" y="46" width="6" height="24" rx="3" fill="#1E293B" />
            <rect x="22" y="46" width="6" height="24" rx="3" fill="#1E293B" />
            <path d="M8 32 L-8 20" stroke="#FBBF24" strokeWidth="5" strokeLinecap="round" />
          </g>

          {/* Character 4 (Celebrating with Thumbs Up) */}
          <g transform="translate(410, 260)">
            <circle cx="20" cy="14" r="10" fill="#FBBF24" />
            <path d="M10 14 C10 6 30 6 30 14 Z" fill="#E44332" />
            <path d="M8 46 C8 28 32 28 32 46 Z" fill="#E44332" />
            <rect x="12" y="46" width="6" height="26" rx="3" fill="#1E293B" />
            <rect x="22" y="46" width="6" height="26" rx="3" fill="#1E293B" />
            {/* Magnifying Glass */}
            <circle cx="-8" cy="14" r="12" stroke="#38BDF8" strokeWidth="3.5" fill="none" />
            <line x1="-2" y1="21" x2="8" y2="33" stroke="#1E293B" strokeWidth="3.5" strokeLinecap="round" />
          </g>
        </svg>
      </div>
    </div>
  );
};

export default AuthBackground;

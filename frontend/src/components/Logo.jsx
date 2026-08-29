const Logo = ({ size = 'md', className = '' }) => {
  const sizeMap = {
    xs: 'w-5 h-5',
    sm: 'w-7 h-7',
    md: 'w-9 h-9',
    lg: 'w-10 h-10',
    xl: 'w-12 h-12',
  };

  const dim = sizeMap[size] || sizeMap.md;

  return (
    <div className={`relative flex items-center justify-center shrink-0 ${dim} ${className}`}>
      <svg
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full drop-shadow-sm"
      >
        <defs>
          <linearGradient id="tfBgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#EF4444" />
            <stop offset="50%" stopColor="#E44332" />
            <stop offset="100%" stopColor="#DC2626" />
          </linearGradient>
          <linearGradient id="tfFlowGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FED7AA" />
            <stop offset="50%" stopColor="#FCA5A5" />
            <stop offset="100%" stopColor="#FEF08A" />
          </linearGradient>
          <filter id="tfGlow" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="2" stdDeviation="2" floodColor="#E44332" floodOpacity="0.35" />
          </filter>
        </defs>

        {/* Outer Rounded Container Badge */}
        <rect width="40" height="40" rx="11" fill="url(#tfBgGrad)" filter="url(#tfGlow)" />
        <rect x="0.5" y="0.5" width="39" height="39" rx="10.5" stroke="white" strokeOpacity="0.2" />

        {/* Modern Geometric Flow Glyph (T + F + Arrow Stream) */}
        {/* Top Horizontal Flow Bar */}
        <path
          d="M10 13.5C10 12.1193 11.1193 11 12.5 11H27.5C28.8807 11 30 12.1193 30 13.5C30 14.8807 28.8807 16 27.5 16H12.5C11.1193 16 10 14.8807 10 13.5Z"
          fill="white"
        />

        {/* Vertical T Stem */}
        <path
          d="M17.5 16V27.5C17.5 28.8807 18.6193 30 20 30C21.3807 30 22.5 28.8807 22.5 27.5V16H17.5Z"
          fill="white"
        />

        {/* F Flow Arm & Forward Pulse */}
        <path
          d="M22.5 20.5H27C28.1046 20.5 29 19.6046 29 18.5C29 17.3954 28.1046 16.5 27 16.5H22.5V20.5Z"
          fill="url(#tfFlowGrad)"
        />

        {/* Forward Momentum Node */}
        <circle cx="27" cy="25" r="2.75" fill="#38BDF8" />
      </svg>
    </div>
  );
};

export default Logo;

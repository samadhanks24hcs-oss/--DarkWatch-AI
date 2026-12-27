import React from 'react';

interface DarkWatchLogoProps {
  compact?: boolean;
  size?: number;
}

/**
 * Custom Shield-and-Eye cybersecurity SVG brand mark for DarkWatch AI.
 */
export const DarkWatchLogo: React.FC<DarkWatchLogoProps> = ({
  compact = false,
  size = 32,
}) => {
  return (
    <div className="flex items-center gap-2.5 shrink-0 select-none">
      <svg
        width={size}
        height={size}
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <defs>
          <linearGradient id="dwShieldGrad" x1="6" y1="4" x2="34" y2="36" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#3B82F6" />
            <stop offset="55%" stopColor="#06B6D4" />
            <stop offset="100%" stopColor="#8B5CF6" />
          </linearGradient>
          <linearGradient id="dwInnerGrad" x1="20" y1="8" x2="20" y2="34" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#121D30" />
            <stop offset="100%" stopColor="#080D19" />
          </linearGradient>
        </defs>
        {/* Outer Shield */}
        <path
          d="M20 3L6 8.5V19.2C6 28.4 11.9 35.4 20 37.5C28.1 35.4 34 28.4 34 19.2V8.5L20 3Z"
          fill="url(#dwInnerGrad)"
          stroke="url(#dwShieldGrad)"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        {/* Stylized Eye */}
        <path
          d="M10.5 19.5C12.9 15.6 16.2 13.7 20 13.7C23.8 13.7 27.1 15.6 29.5 19.5C27.1 23.4 23.8 25.3 20 25.3C16.2 25.3 12.9 23.4 10.5 19.5Z"
          stroke="#06B6D4"
          strokeWidth="1.9"
          strokeLinejoin="round"
        />
        {/* Iris & Pupil */}
        <circle cx="20" cy="19.5" r="3.4" fill="#3B82F6" />
        <circle cx="20" cy="19.5" r="1.4" fill="#F8FAFC" />
      </svg>

      {!compact && (
        <span className="font-display text-[17px] font-bold tracking-tight dw-text-primary whitespace-nowrap">
          DarkWatch <span className="text-[#06B6D4]">AI</span>
        </span>
      )}
    </div>
  );
};

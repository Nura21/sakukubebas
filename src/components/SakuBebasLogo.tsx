import React from 'react';

interface SakuBebasLogoProps {
  size?: number;
  variant?: 'primary' | 'dark' | 'mark';
  className?: string;
}

export const SakuBebasLogo: React.FC<SakuBebasLogoProps> = ({ size = 64, variant = 'primary', className = '' }) => {
  if (variant === 'mark') {
    return (
      <div
        className={`inline-flex items-center justify-center rounded-2xl ${className}`}
        style={{ width: size, height: size, backgroundColor: '#EEF2FF' }}
      >
        <svg
          width={size * 0.56}
          height={size * 0.56}
          viewBox="0 0 24 24"
          fill="none"
          stroke="#4338CA"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1" />
          <path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4" />
        </svg>
      </div>
    );
  }

  const bg = variant === 'dark' ? '#4F46E5' : '#181B24';
  const pocket = variant === 'dark' ? '#3730A3' : '#4338CA';

  return (
    <svg width={size} height={size} viewBox="0 0 120 120" fill="none" className={className} aria-label="Logo SakuBebas">
      <rect width="120" height="120" rx="28" fill={bg} />
      <path
        d="M34 45C34 36.7157 40.7157 30 49 30H80C83.3137 30 86 32.6863 86 36V48C86 51.3137 83.3137 54 80 54H51C47.6863 54 45 56.6863 45 60C45 63.3137 47.6863 66 51 66H71C79.2843 66 86 72.7157 86 81C86 85.9706 81.9706 90 77 90H40C36.6863 90 34 87.3137 34 84V72C34 68.6863 36.6863 66 40 66H69C72.3137 66 75 63.3137 75 60C75 56.6863 72.3137 54 69 54H49C40.7157 54 34 49.9706 34 45Z"
        fill={pocket}
        fillOpacity="0.4"
      />
      <path
        d="M38 44C38 38.4772 42.4772 34 48 34H82C84.2091 34 86 35.7909 86 38V50C86 52.2091 84.2091 54 82 54H54C49.5817 54 46 57.5817 46 62C46 66.4183 49.5817 70 54 70H76C81.5228 70 86 74.4772 86 80V82C86 84.2091 84.2091 86 82 86H44C40.6863 86 38 83.3137 38 80V74C38 71.7909 39.7909 70 42 70H68C71.3137 70 74 67.3137 74 64C74 60.6863 71.3137 58 68 58H48C42.4772 58 38 53.5228 38 48V44Z"
        fill="#FFFFFF"
      />
      <path d="M52 50H86V64H52C48.134 64 45 60.866 45 57C45 53.134 48.134 50 52 50Z" fill={pocket} />
      <circle cx="72" cy="57" r="5" fill="#10B981" />
    </svg>
  );
};

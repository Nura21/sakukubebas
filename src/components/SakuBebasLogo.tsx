import React from 'react';

interface SakuBebasLogoProps {
  size?: number;
  variant?: 'primary' | 'dark' | 'mark' | 'emerald';
  className?: string;
}

export const SakuBebasLogo: React.FC<SakuBebasLogoProps> = ({ size = 64, variant = 'emerald', className = '' }) => {
  if (variant === 'emerald') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        className={className}
        aria-label="Logo Saku Bebas"
      >
        {/* Stylized wallet/vault emblem matching v3.1 white tile logo */}
        <rect x="10" y="16" width="44" height="34" rx="11" fill="#0B3F2E" />
        <path d="M16 16C16 11.5817 19.5817 8 24 8H42C45.3137 8 48 10.6863 48 14V16H16Z" fill="#059669" />
        <rect x="34" y="27" width="22" height="13" rx="6.5" fill="#10B981" />
        <circle cx="42" cy="33.5" r="3.2" fill="#FFFFFF" />
        <circle cx="24" cy="27" r="3" fill="#FBBF24" />
      </svg>
    );
  }

  if (variant === 'mark') {
    return (
      <div
        className={`inline-flex items-center justify-center rounded-2xl ${className}`}
        style={{ width: size, height: size, backgroundColor: '#ECFDF5' }}
      >
        <svg
          width={size * 0.56}
          height={size * 0.56}
          viewBox="0 0 24 24"
          fill="none"
          stroke="#059669"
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

  const bg = variant === 'dark' ? '#0B3F2E' : '#05241A';
  const pocket = '#059669';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      fill="none"
      className={className}
      aria-label="Logo Saku Bebas"
    >
      <rect width="120" height="120" rx="28" fill={bg} />
      <path
        d="M38 44C38 38.4772 42.4772 34 48 34H82C84.2091 34 86 35.7909 86 38V50C86 52.2091 84.2091 54 82 54H54C49.5817 54 46 57.5817 46 62C46 66.4183 49.5817 70 54 70H76C81.5228 70 86 74.4772 86 80V82C86 84.2091 84.2091 86 82 86H44C40.6863 86 38 83.3137 38 80V74C38 71.7909 39.7909 70 42 70H68C71.3137 70 74 67.3137 74 64C74 60.6863 71.3137 58 68 58H48C42.4772 58 38 53.5228 38 48V44Z"
        fill="#FFFFFF"
      />
      <path d="M52 50H86V64H52C48.134 64 45 60.866 45 57C45 53.134 48.134 50 52 50Z" fill={pocket} />
      <circle cx="72" cy="57" r="5" fill="#FBBF24" />
    </svg>
  );
};

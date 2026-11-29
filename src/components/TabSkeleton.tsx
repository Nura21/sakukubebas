import React from 'react';

interface TabSkeletonProps {
  variant: 'kantong' | 'laporan' | 'pengaturan';
}

export const TabSkeleton: React.FC<TabSkeletonProps> = ({ variant }) => {
  return (
    <div className="sb-container space-y-3 py-1" aria-busy="true" aria-label="Memuat tampilan">
      <div className="sb-top-loading-bar" />
      {variant === 'kantong' && (
        <>
          <div className="flex items-center justify-between">
            <div className="space-y-2">
              <div className="sb-shimmer h-3 w-28 rounded-md" />
              <div className="sb-shimmer h-6 w-40 rounded-lg" />
            </div>
            <div className="sb-shimmer h-9 w-28 rounded-xl" />
          </div>
          <div className="sb-shimmer h-36 w-full rounded-2xl" />
          <div className="sb-shimmer h-4 w-36 rounded-md mt-2" />
          <div className="sb-card-grid">
            <div className="sb-shimmer h-28 w-full rounded-2xl" />
            <div className="sb-shimmer h-28 w-full rounded-2xl" />
            <div className="sb-shimmer h-28 w-full rounded-2xl" />
          </div>
        </>
      )}

      {variant === 'laporan' && (
        <>
          <div className="space-y-2">
            <div className="sb-shimmer h-3 w-24 rounded-md" />
            <div className="sb-shimmer h-6 w-44 rounded-lg" />
          </div>
          <div className="sb-shimmer h-10 w-full rounded-xl" />
          <div className="sb-shimmer h-36 w-full rounded-2xl" />
          <div className="sb-shimmer h-40 w-full rounded-2xl" />
        </>
      )}

      {variant === 'pengaturan' && (
        <>
          <div className="space-y-2">
            <div className="sb-shimmer h-3 w-32 rounded-md" />
            <div className="sb-shimmer h-6 w-36 rounded-lg" />
          </div>
          <div className="space-y-2.5">
            <div className="sb-shimmer h-16 w-full rounded-2xl" />
            <div className="sb-shimmer h-16 w-full rounded-2xl" />
            <div className="sb-shimmer h-16 w-full rounded-2xl" />
            <div className="sb-shimmer h-16 w-full rounded-2xl" />
          </div>
        </>
      )}
    </div>
  );
};

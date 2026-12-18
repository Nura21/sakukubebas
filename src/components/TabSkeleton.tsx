import React from 'react';

interface TabSkeletonProps {
  variant: 'kantong' | 'transaksi' | 'pengaturan';
}

export const TabSkeleton: React.FC<TabSkeletonProps> = ({ variant }) => {
  return (
    <div className="sb-container space-y-3 py-2 px-4" aria-busy="true" aria-label="Memuat tampilan">
      {variant === 'kantong' && (
        <>
          <div className="flex items-center justify-between">
            <div className="sb-shimmer h-6 w-40 rounded-lg" />
            <div className="sb-shimmer h-9 w-9 rounded-xl" />
          </div>
          <div className="sb-shimmer h-36 w-full rounded-[24px]" />
          <div className="sb-shimmer h-4 w-36 rounded-md mt-2" />
          <div className="space-y-3">
            <div className="sb-shimmer h-28 w-full rounded-[20px]" />
            <div className="sb-shimmer h-28 w-full rounded-[20px]" />
            <div className="sb-shimmer h-28 w-full rounded-[20px]" />
          </div>
        </>
      )}

      {variant === 'transaksi' && (
        <>
          <div className="sb-shimmer h-6 w-40 rounded-lg" />
          <div className="sb-shimmer h-11 w-full rounded-2xl" />
          <div className="sb-shimmer h-11 w-full rounded-2xl" />
          <div className="space-y-2.5">
            <div className="sb-shimmer h-18 w-full rounded-[20px]" />
            <div className="sb-shimmer h-18 w-full rounded-[20px]" />
            <div className="sb-shimmer h-18 w-full rounded-[20px]" />
          </div>
        </>
      )}

      {variant === 'pengaturan' && (
        <>
          <div className="sb-shimmer h-7 w-36 rounded-lg" />
          <div className="sb-shimmer h-80 w-full rounded-[20px]" />
          <div className="sb-shimmer h-16 w-full rounded-[20px]" />
        </>
      )}
    </div>
  );
};

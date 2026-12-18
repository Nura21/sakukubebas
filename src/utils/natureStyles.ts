import type { BucketNatureCode } from '../types/budget';

export interface NatureStyleMeta {
  code: BucketNatureCode;
  label: string;
  shortLabel: string;
  bg: string;
  color: string;
}

export const BUCKET_NATURE_META: Record<BucketNatureCode, NatureStyleMeta> = {
  NEEDS: {
    code: 'NEEDS',
    label: 'Kebutuhan Wajib',
    shortLabel: 'Wajib',
    bg: 'rgba(37, 99, 235, 0.12)',
    color: '#2563EB',
  },
  SAVINGS: {
    code: 'SAVINGS',
    label: 'Simpanan',
    shortLabel: 'Simpanan',
    bg: 'var(--status-savings-soft)',
    color: 'var(--status-savings)',
  },
  WANTS: {
    code: 'WANTS',
    label: 'Keinginan',
    shortLabel: 'Keinginan',
    bg: 'var(--status-warning-soft)',
    color: 'var(--status-warning)',
  },
  SOCIAL: {
    code: 'SOCIAL',
    label: 'Sosial & Keluarga',
    shortLabel: 'Sosial',
    bg: 'rgba(124, 58, 237, 0.12)',
    color: '#7C3AED',
  },
};

export const BUCKET_NATURE_OPTIONS: { value: BucketNatureCode | ''; label: string }[] = [
  { value: '', label: 'Bebas / Tidak diklasifikasi' },
  { value: 'NEEDS', label: BUCKET_NATURE_META.NEEDS.label },
  { value: 'SAVINGS', label: BUCKET_NATURE_META.SAVINGS.label },
  { value: 'WANTS', label: BUCKET_NATURE_META.WANTS.label },
  { value: 'SOCIAL', label: BUCKET_NATURE_META.SOCIAL.label },
];

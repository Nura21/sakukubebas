export const CATEGORY_ICON_KEYS = [
  'wallet',
  'home',
  'utensils',
  'coffee',
  'piggy',
  'heart',
  'card',
  'bag',
  'car',
  'gamepad',
  'briefcase',
  'gift',
] as const;

export const EXTRA_CUSTOM_ICONS = [
  'graduation',
  'plane',
  'music',
  'stethoscope',
  'smartphone',
  'zap',
  'dumbbell',
  'book',
  'baby',
  'wrench',
  'shirt',
  'pet',
] as const;

export type CategoryIconKey = (typeof CATEGORY_ICON_KEYS)[number] | (typeof EXTRA_CUSTOM_ICONS)[number];

export const SYSTEM_ICON_KEYS = [
  'pouch',
  'receipt-dollar',
  'wallet',
  'pie-chart',
  'sliders',
  'plus',
  'cal-plus',
  'shield',
  'sparkles',
  'compass',
  'lightbulb',
  'info',
  'download',
  'lock',
] as const;

export type SystemIconKey = (typeof SYSTEM_ICON_KEYS)[number];

export type AppIconKey = CategoryIconKey | SystemIconKey;

export const CATEGORY_COLORS = [
  { hex: '#10B981', label: 'Emerald' },
  { hex: '#2563EB', label: 'Biru' },
  { hex: '#0891B2', label: 'Cyan' },
  { hex: '#D97706', label: 'Amber' },
  { hex: '#7C3AED', label: 'Ungu' },
  { hex: '#E11D48', label: 'Rose' },
  { hex: '#4338CA', label: 'Indigo' },
  { hex: '#0D9488', label: 'Teal' },
] as const;

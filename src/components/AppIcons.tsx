import {
  Baby,
  BookOpen,
  Briefcase,
  CalendarPlus,
  Car,
  Coffee,
  Compass,
  CreditCard,
  Download,
  Dumbbell,
  Gamepad2,
  Gift,
  GraduationCap,
  Heart,
  Home,
  Info,
  Lightbulb,
  Lock,
  type LucideIcon,
  Music,
  PawPrint,
  PieChart,
  PiggyBank,
  Plane,
  Plus,
  ShieldCheck,
  Shirt,
  ShoppingBag,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Stethoscope,
  Utensils,
  Wallet,
  Wrench,
  Zap,
} from 'lucide-react';
import React from 'react';

/**
 * Custom SVG: Kantong serut + simbol $ (v3.0 Spec Standard Iconography)
 */
export const MoneyPouchIcon: React.FC<{ size?: number; color?: string; className?: string; strokeWidth?: number }> = ({
  size = 20,
  color = 'currentColor',
  className = '',
  strokeWidth = 1.9,
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke={color}
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M9 5.5 7.5 3h9L15 5.5" />
    <path d="M8.5 6.5h7" />
    <path d="M8.5 6.5C5.5 8.5 4 11.7 4 15.2 4 18.8 6.8 21 12 21s8-2.2 8-5.8c0-3.5-1.5-6.7-4.5-8.7" />
    <path d="M12 10.2v7.2" />
    <path d="M14.1 11.8c0-.9-.95-1.5-2.1-1.5s-2.1.6-2.1 1.5c0 .95.95 1.35 2.1 1.6 1.15.25 2.1.65 2.1 1.6s-.95 1.5-2.1 1.5-2.1-.6-2.1-1.5" />
  </svg>
);

/**
 * Custom SVG: Receipt + simbol $ (v3.0 Spec Standard Iconography for Transaksi)
 */
export const ReceiptDollarIcon: React.FC<{
  size?: number;
  color?: string;
  className?: string;
  strokeWidth?: number;
}> = ({ size = 20, color = 'currentColor', className = '', strokeWidth = 1.9 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke={color}
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M5 3v18l2.5-1.5L10 21l2-1.5L14 21l2.5-1.5L19 21V3l-2.5 1.5L14 3l-2 1.5L10 3 7.5 4.5 5 3Z" />
    <path d="M12 8v8" />
    <path d="M14.2 9.8c0-.9-1-1.5-2.2-1.5s-2.2.6-2.2 1.5c0 .9 1 1.3 2.2 1.6 1.2.3 2.2.7 2.2 1.6s-1 1.5-2.2 1.5-2.2-.6-2.2-1.5" />
  </svg>
);

const ICON_MAP: Record<string, LucideIcon> = {
  wallet: Wallet,
  'pie-chart': PieChart,
  sliders: SlidersHorizontal,
  plus: Plus,
  'cal-plus': CalendarPlus,
  shield: ShieldCheck,
  sparkles: Sparkles,
  compass: Compass,
  lightbulb: Lightbulb,
  info: Info,
  download: Download,
  lock: Lock,
  home: Home,
  utensils: Utensils,
  coffee: Coffee,
  piggy: PiggyBank,
  heart: Heart,
  card: CreditCard,
  bag: ShoppingBag,
  car: Car,
  gamepad: Gamepad2,
  briefcase: Briefcase,
  gift: Gift,
  graduation: GraduationCap,
  plane: Plane,
  music: Music,
  stethoscope: Stethoscope,
  smartphone: Smartphone,
  zap: Zap,
  dumbbell: Dumbbell,
  book: BookOpen,
  baby: Baby,
  wrench: Wrench,
  shirt: Shirt,
  pet: PawPrint,
};

interface AppIconProps {
  name: string;
  size?: number;
  className?: string;
  color?: string;
  strokeWidth?: number;
}

export const AppIcon: React.FC<AppIconProps> = ({ name, size = 20, className = '', color, strokeWidth = 2 }) => {
  if (name === 'pouch') {
    return <MoneyPouchIcon size={size} className={className} color={color} strokeWidth={strokeWidth} />;
  }
  if (name === 'receipt-dollar') {
    return <ReceiptDollarIcon size={size} className={className} color={color} strokeWidth={strokeWidth} />;
  }
  if (name.startsWith('emoji:')) {
    const glyph = name.slice(6);
    return (
      <span
        className={`inline-flex items-center justify-center leading-none select-none ${className}`}
        style={{ fontSize: `${Math.round(size * 0.95)}px`, width: size, height: size }}
        aria-hidden="true"
      >
        {glyph}
      </span>
    );
  }
  const Icon = ICON_MAP[name] ?? Wallet;
  return <Icon size={size} className={className} color={color} strokeWidth={strokeWidth} />;
};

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
  strokeWidth = 2,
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
    <path d="M9.2 3h5.6l-1.1 3.3h-3.4L9.2 3Z" />
    <path d="M8.5 6.5h7" />
    <path d="M8.8 6.5C5.9 8.7 4.3 11.9 4.3 15.3c0 3.4 2.6 5.7 7.7 5.7s7.7-2.3 7.7-5.7c0-3.4-1.6-6.6-4.5-8.8" />
    <path d="M12 10.1v8.4" strokeWidth="1.65" />
    <path
      d="M14.1 12.1c0-.85-.94-1.45-2.1-1.45s-2.1.6-2.1 1.45c0 .95.95 1.32 2.1 1.65 1.15.33 2.1.7 2.1 1.68 0 .9-.94 1.52-2.1 1.52s-2.1-.62-2.1-1.52"
      strokeWidth="1.65"
    />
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

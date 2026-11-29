import {
  ArrowLeftRight,
  Briefcase,
  CalendarPlus,
  Car,
  Coffee,
  Compass,
  CreditCard,
  Download,
  Gamepad2,
  Gift,
  Heart,
  Home,
  Info,
  Lightbulb,
  type LucideIcon,
  PieChart,
  PiggyBank,
  Plus,
  ShieldCheck,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  Utensils,
  Wallet,
} from 'lucide-react';
import React from 'react';

const ICON_MAP: Record<string, LucideIcon> = {
  wallet: Wallet,
  'pie-chart': PieChart,
  sliders: SlidersHorizontal,
  plus: Plus,
  'cal-plus': CalendarPlus,
  reallocate: ArrowLeftRight,
  shield: ShieldCheck,
  sparkles: Sparkles,
  compass: Compass,
  lightbulb: Lightbulb,
  info: Info,
  download: Download,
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
};

interface AppIconProps {
  name: string;
  size?: number;
  className?: string;
  color?: string;
  strokeWidth?: number;
}

export const AppIcon: React.FC<AppIconProps> = ({ name, size = 20, className = '', color, strokeWidth = 2 }) => {
  const Icon = ICON_MAP[name] ?? Wallet;
  return <Icon size={size} className={className} color={color} strokeWidth={strokeWidth} />;
};

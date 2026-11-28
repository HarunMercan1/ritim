import React from 'react';
import {
  Bell,
  BookOpen,
  Briefcase,
  Calendar,
  CheckSquare,
  Clock,
  CreditCard,
  Droplets,
  Dumbbell,
  Flame,
  Heart,
  Pill,
  ShoppingBag,
  Sparkles,
  Star,
  StickyNote,
} from 'lucide-react';

export const ICON_OPTIONS = [
  { id: 'pill', label: 'İlaç' },
  { id: 'calendar', label: 'Takvim' },
  { id: 'check-square', label: 'Görev' },
  { id: 'sticky-note', label: 'Not' },
  { id: 'flame', label: 'Alışkanlık' },
  { id: 'droplets', label: 'Su / Sağlık' },
  { id: 'book-open', label: 'Okuma' },
  { id: 'dumbbell', label: 'Spor' },
  { id: 'credit-card', label: 'Ödeme' },
  { id: 'heart', label: 'Yaşam' },
  { id: 'star', label: 'Favori' },
  { id: 'bell', label: 'Hatırlatma' },
  { id: 'sparkles', label: 'Rutin' },
  { id: 'shopping-bag', label: 'Alışveriş' },
  { id: 'briefcase', label: 'İş' },
  { id: 'clock', label: 'Zaman' },
] as const;

export function ModuleIcon({
  name,
  className = 'w-4 h-4',
}: {
  name: string;
  className?: string;
}) {
  const props = { className, strokeWidth: 1.75 };
  switch (name) {
    case 'pill':
      return <Pill {...props} />;
    case 'calendar':
      return <Calendar {...props} />;
    case 'check-square':
      return <CheckSquare {...props} />;
    case 'sticky-note':
      return <StickyNote {...props} />;
    case 'flame':
      return <Flame {...props} />;
    case 'droplets':
      return <Droplets {...props} />;
    case 'book-open':
      return <BookOpen {...props} />;
    case 'dumbbell':
      return <Dumbbell {...props} />;
    case 'credit-card':
      return <CreditCard {...props} />;
    case 'heart':
      return <Heart {...props} />;
    case 'star':
      return <Star {...props} />;
    case 'bell':
      return <Bell {...props} />;
    case 'sparkles':
      return <Sparkles {...props} />;
    case 'shopping-bag':
      return <ShoppingBag {...props} />;
    case 'briefcase':
      return <Briefcase {...props} />;
    case 'clock':
      return <Clock {...props} />;
    default:
      return <Sparkles {...props} />;
  }
}

export const IconPicker: React.FC<{
  value: string;
  onChange: (icon: string) => void;
}> = ({ value, onChange }) => {
  return (
    <div className="grid grid-cols-8 gap-1.5">
      {ICON_OPTIONS.map((opt) => {
        const active = value === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            title={opt.label}
            onClick={() => onChange(opt.id)}
            className={`h-9 rounded-lg flex items-center justify-center border transition-all cursor-pointer ${
              active
                ? 'bg-[#E5A95C]/15 border-[#E5A95C]/50 text-[#E5A95C]'
                : 'bg-[#121210] border-white/[0.06] text-[#9C988E] hover:text-[#F3F1EC] hover:border-white/[0.14]'
            }`}
          >
            <ModuleIcon name={opt.id} className="w-4 h-4" />
          </button>
        );
      })}
    </div>
  );
};

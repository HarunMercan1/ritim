import type { ModuleAccentColor } from '../types';

export const ACCENT_COLORS: Record<
  ModuleAccentColor,
  {
    label: string;
    hex: string;
    textClass: string;
    bgClass: string;
    borderClass: string;
    dotClass: string;
  }
> = {
  gold: {
    label: 'Sıcak Altın',
    hex: '#E5A95C',
    textClass: 'text-[#E5A95C]',
    bgClass: 'bg-[#E5A95C]/12',
    borderClass: 'border-[#E5A95C]/25',
    dotClass: 'bg-[#E5A95C]',
  },
  sage: {
    label: 'Adaçayı Yeşili',
    hex: '#7BB896',
    textClass: 'text-[#7BB896]',
    bgClass: 'bg-[#7BB896]/12',
    borderClass: 'border-[#7BB896]/25',
    dotClass: 'bg-[#7BB896]',
  },
  coral: {
    label: 'Mercan',
    hex: '#E07A68',
    textClass: 'text-[#E07A68]',
    bgClass: 'bg-[#E07A68]/12',
    borderClass: 'border-[#E07A68]/25',
    dotClass: 'bg-[#E07A68]',
  },
  ochre: {
    label: 'Hardal',
    hex: '#D9A45B',
    textClass: 'text-[#D9A45B]',
    bgClass: 'bg-[#D9A45B]/12',
    borderClass: 'border-[#D9A45B]/25',
    dotClass: 'bg-[#D9A45B]',
  },
  slate: {
    label: 'Arduvaz Mavi',
    hex: '#7DA3C4',
    textClass: 'text-[#7DA3C4]',
    bgClass: 'bg-[#7DA3C4]/12',
    borderClass: 'border-[#7DA3C4]/25',
    dotClass: 'bg-[#7DA3C4]',
  },
};

export function getAccent(color?: ModuleAccentColor) {
  return ACCENT_COLORS[color ?? 'gold'] ?? ACCENT_COLORS.gold;
}

export interface CategoryColorTheme {
  cardBg: string;
  cardBorder: string;
  pillBg: string;
  pillText: string;
  priceText: string;
  actionBg: string;
  actionText: string;
  tabActive: string;
}

const THEMES: CategoryColorTheme[] = [
  {
    cardBg: 'bg-gradient-to-br from-white to-sky-50/60',
    cardBorder: 'border-sky-200/80 hover:border-sky-400',
    pillBg: 'bg-sky-100/80',
    pillText: 'text-sky-800',
    priceText: 'text-sky-700',
    actionBg: 'bg-sky-100 group-hover:bg-sky-600',
    actionText: 'text-sky-800 group-hover:text-white',
    tabActive: 'bg-sky-600 text-white shadow-sm shadow-sky-200',
  },
  {
    cardBg: 'bg-gradient-to-br from-white to-amber-50/60',
    cardBorder: 'border-amber-200/80 hover:border-amber-400',
    pillBg: 'bg-amber-100/80',
    pillText: 'text-amber-800',
    priceText: 'text-amber-700',
    actionBg: 'bg-amber-100 group-hover:bg-amber-600',
    actionText: 'text-amber-800 group-hover:text-white',
    tabActive: 'bg-amber-600 text-white shadow-sm shadow-amber-200',
  },
  {
    cardBg: 'bg-gradient-to-br from-white to-violet-50/60',
    cardBorder: 'border-violet-200/80 hover:border-violet-400',
    pillBg: 'bg-violet-100/80',
    pillText: 'text-violet-800',
    priceText: 'text-violet-700',
    actionBg: 'bg-violet-100 group-hover:bg-violet-600',
    actionText: 'text-violet-800 group-hover:text-white',
    tabActive: 'bg-violet-600 text-white shadow-sm shadow-violet-200',
  },
  {
    cardBg: 'bg-gradient-to-br from-white to-rose-50/60',
    cardBorder: 'border-rose-200/80 hover:border-rose-400',
    pillBg: 'bg-rose-100/80',
    pillText: 'text-rose-800',
    priceText: 'text-rose-700',
    actionBg: 'bg-rose-100 group-hover:bg-rose-600',
    actionText: 'text-rose-800 group-hover:text-white',
    tabActive: 'bg-rose-600 text-white shadow-sm shadow-rose-200',
  },
  {
    cardBg: 'bg-gradient-to-br from-white to-teal-50/60',
    cardBorder: 'border-teal-200/80 hover:border-teal-400',
    pillBg: 'bg-teal-100/80',
    pillText: 'text-teal-800',
    priceText: 'text-teal-700',
    actionBg: 'bg-teal-100 group-hover:bg-teal-600',
    actionText: 'text-teal-800 group-hover:text-white',
    tabActive: 'bg-teal-600 text-white shadow-sm shadow-teal-200',
  },
];

export function getCategoryTheme(categoryName?: string, fallbackIndex = 0): CategoryColorTheme {
  if (!categoryName) {
    return THEMES[fallbackIndex % THEMES.length];
  }
  let hash = 0;
  for (let i = 0; i < categoryName.length; i++) {
    hash = (hash * 31 + categoryName.charCodeAt(i)) >>> 0;
  }
  return THEMES[hash % THEMES.length];
}

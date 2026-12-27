import { DepartmentArea } from '../types';

export const DEPARTMENT_AREAS: DepartmentArea[] = [
  'Tecnología y Proyectos Digitales',
  'Diseño e Identidad',
  'Marketing y Business Development',
  'Legal, Compliance, Risk & Governance',
  'RRHH y Operaciones',
  'Administrador',
];

export const AREA_COLORS: Record<DepartmentArea, string> = {
  'Tecnología y Proyectos Digitales': '#003F9B', // Wohrx Azul
  'Diseño e Identidad': '#0D9488', // Wohrx Teal Creativo
  'Marketing y Business Development': '#FF3282', // Wohrx Magenta
  'Legal, Compliance, Risk & Governance': '#D97706', // Ámbar Ejecutivo
  'RRHH y Operaciones': '#5E47DF', // Wohrx Violeta
  Administrador: '#141313', // Wohrx Negro
};

export interface AreaVisualStyle {
  hex: string;
  avatarClass: string;
  badgeClass: string;
  labelClass: string;
  dotClass: string;
  barClass: string;
}

export const AREA_STYLES: Record<DepartmentArea, AreaVisualStyle> = {
  'Tecnología y Proyectos Digitales': {
    hex: '#003F9B',
    avatarClass:
      'bg-[#003F9B]/12 dark:bg-[#003F9B]/45 text-[#003F9B] dark:text-[#FFFAF8] border-[#003F9B]/25 dark:border-[#003F9B]/80',
    badgeClass:
      'bg-[#003F9B]/10 dark:bg-[#003F9B]/38 text-[#003F9B] dark:text-[#FFFAF8] font-semibold',
    labelClass: 'text-[#003F9B] dark:text-[#A8C7FA]',
    dotClass: 'bg-[#003F9B] dark:bg-[#5E8FE6]',
    barClass: 'bg-[#003F9B]',
  },
  'Diseño e Identidad': {
    hex: '#0D9488',
    avatarClass:
      'bg-[#0D9488]/12 dark:bg-[#14B8A6]/25 text-[#0F766E] dark:text-[#5EEAD4] border-[#0D9488]/25 dark:border-[#14B8A6]/40',
    badgeClass:
      'bg-[#0D9488]/10 dark:bg-[#14B8A6]/20 text-[#0F766E] dark:text-[#5EEAD4] font-semibold',
    labelClass: 'text-[#0F766E] dark:text-[#2DD4BF]',
    dotClass: 'bg-[#0D9488] dark:bg-[#2DD4BF]',
    barClass: 'bg-[#0D9488]',
  },
  'Marketing y Business Development': {
    hex: '#FF3282',
    avatarClass:
      'bg-[#FF3282]/12 dark:bg-[#FF3282]/30 text-[#D91B66] dark:text-[#FFFAF8] border-[#FF3282]/25 dark:border-[#FF3282]/60',
    badgeClass:
      'bg-[#FF3282]/10 dark:bg-[#FF3282]/24 text-[#FF3282] dark:text-[#FFFAF8] font-semibold',
    labelClass: 'text-[#D91B66] dark:text-[#FF6BA4]',
    dotClass: 'bg-[#FF3282]',
    barClass: 'bg-[#FF3282]',
  },
  'Legal, Compliance, Risk & Governance': {
    hex: '#D97706',
    avatarClass:
      'bg-[#D97706]/12 dark:bg-[#F59E0B]/25 text-[#B45309] dark:text-[#FCD34D] border-[#D97706]/25 dark:border-[#F59E0B]/40',
    badgeClass:
      'bg-[#D97706]/10 dark:bg-[#F59E0B]/20 text-[#B45309] dark:text-[#FCD34D] font-semibold',
    labelClass: 'text-[#B45309] dark:text-[#FBBF24]',
    dotClass: 'bg-[#D97706] dark:bg-[#FBBF24]',
    barClass: 'bg-[#D97706]',
  },
  'RRHH y Operaciones': {
    hex: '#5E47DF',
    avatarClass:
      'bg-[#5E47DF]/12 dark:bg-[#5E47DF]/40 text-[#5E47DF] dark:text-[#FFFAF8] border-[#5E47DF]/25 dark:border-[#5E47DF]/70',
    badgeClass:
      'bg-[#5E47DF]/10 dark:bg-[#5E47DF]/32 text-[#5E47DF] dark:text-[#FFFAF8] font-semibold',
    labelClass: 'text-[#5E47DF] dark:text-[#B8A9FF]',
    dotClass: 'bg-[#5E47DF] dark:bg-[#8E7CFF]',
    barClass: 'bg-[#5E47DF]',
  },
  Administrador: {
    hex: '#141313',
    avatarClass:
      'bg-[#141313]/10 dark:bg-[#8F9193]/20 text-[#141313] dark:text-[#FFFAF8] border-[#141313]/20 dark:border-[#8F9193]/40',
    badgeClass:
      'bg-[#141313]/10 dark:bg-[#8F9193]/18 text-[#141313] dark:text-[#FFFAF8] font-semibold',
    labelClass: 'text-[#141313] dark:text-[#FFFAF8]',
    dotClass: 'bg-[#141313] dark:bg-[#FFFAF8]',
    barClass: 'bg-[#141313] dark:bg-[#8F9193]',
  },
};

const CANONICAL_AREA_SET = new Set<string>(DEPARTMENT_AREAS);

/**
 * Normalizes legacy department names ('Marketing', 'Sistemas', 'RRHH') to the
 * updated organization structure, handling collaborator-specific splits cleanly.
 */
export function normalizeDepartmentArea(
  area?: string,
  userId?: string,
  userName?: string
): DepartmentArea {
  const trimmed = (area || '').trim();
  const isCamila =
    userId === 'user-camila' ||
    (userName || '').toLowerCase().includes('camila');

  if (CANONICAL_AREA_SET.has(trimmed)) {
    return trimmed as DepartmentArea;
  }

  const lower = trimmed.toLowerCase();
  if (lower === 'sistemas' || lower.includes('tecnolog')) {
    return 'Tecnología y Proyectos Digitales';
  }
  if (lower.includes('diseño') || lower.includes('identidad')) {
    return 'Diseño e Identidad';
  }
  if (lower === 'marketing' || lower.includes('business development')) {
    return isCamila ? 'Diseño e Identidad' : 'Marketing y Business Development';
  }
  if (
    lower.includes('legal') ||
    lower.includes('compliance') ||
    lower.includes('risk') ||
    lower.includes('governance')
  ) {
    // Preserve 'Administración & Legal' project under Administrador if explicitly Administrador
    if (lower === 'administración & legal') return 'Administrador';
    return 'Legal, Compliance, Risk & Governance';
  }
  if (lower === 'rrhh' || lower.includes('operaciones')) {
    return 'RRHH y Operaciones';
  }
  if (lower === 'administrador' || lower.includes('admin')) {
    return 'Administrador';
  }

  if (isCamila) return 'Diseño e Identidad';
  return 'Tecnología y Proyectos Digitales';
}

export function getAreaStyle(area?: DepartmentArea | string): AreaVisualStyle {
  if (area && area in AREA_STYLES) {
    return AREA_STYLES[area as DepartmentArea];
  }
  const normalized = normalizeDepartmentArea(area);
  return AREA_STYLES[normalized];
}

export function getInitials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type { DosageSchedule, FoodTiming, MedicineCategory, MedicineTrail, PrescriptionItem } from './types';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(amount: number, currency = 'INR', locale = 'en-IN'): string {
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function isOralCategory(category: MedicineCategory): boolean {
  return category === 'tablet' || category === 'capsule' || category === 'supplement';
}

export function isTopicalCategory(category: MedicineCategory): boolean {
  return (
    category === 'serum' ||
    category === 'cream' ||
    category === 'shampoo' ||
    category === 'facewash' ||
    category === 'sunscreen'
  );
}

export function formatScheduleChips(schedule: DosageSchedule): string {
  const parts: string[] = [];
  if (schedule.m) parts.push('M');
  if (schedule.a) parts.push('A');
  if (schedule.e) parts.push('E');
  if (schedule.n) parts.push('N');
  return parts.length > 0 ? parts.join(' - ') : 'As directed';
}

export function formatRegimenSummary(item: {
  category: MedicineCategory;
  schedule: DosageSchedule;
  foodTiming?: FoodTiming;
  quantity: string;
  frequencyNote?: string;
}): string {
  const parts: string[] = [];
  if (item.frequencyNote) {
    parts.push(item.frequencyNote);
  } else {
    parts.push(formatScheduleChips(item.schedule));
  }
  if (isOralCategory(item.category) && item.foodTiming) {
    parts.push(item.foodTiming === 'before' ? 'Before food' : 'After food');
  }
  if (item.quantity.trim()) {
    parts.push(item.quantity.trim());
  }
  return parts.join(' • ');
}

export function calculateConsultationTotal(
  consultationFee: number,
  prescriptions: PrescriptionItem[],
  discount: number
): number {
  const itemsTotal = prescriptions
    .filter((p) => p.isPayable)
    .reduce((sum, p) => sum + p.price, 0);
  return Math.max(0, consultationFee + itemsTotal - Math.max(0, discount));
}

export function getCategoryLabel(category: MedicineCategory): string {
  const map: Record<MedicineCategory, string> = {
    tablet: 'Tablet',
    capsule: 'Capsule',
    supplement: 'Supplement',
    serum: 'Serum',
    cream: 'Cream',
    shampoo: 'Shampoo',
    facewash: 'Face Wash',
    sunscreen: 'Sunscreen',
    procedure: 'Procedure',
  };
  return map[category];
}

export function createId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function getTrailDisplayDosage(trail: MedicineTrail): string {
  return formatRegimenSummary(trail);
}

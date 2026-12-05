import crypto from 'crypto';
import { IVariantAttributes } from '../types/domain.types';

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function buildVariantLabel(attributes: IVariantAttributes, fallback = 'Standard'): string {
  const orderedKeys = ['size', 'color', 'fit', 'material'];
  const parts: string[] = [];

  for (const key of orderedKeys) {
    const val = attributes[key]?.trim();
    if (val) parts.push(val);
  }

  for (const [key, val] of Object.entries(attributes)) {
    if (!orderedKeys.includes(key) && val && val.trim()) {
      parts.push(`${key}: ${val.trim()}`);
    }
  }

  return parts.length > 0 ? parts.join(' / ') : fallback;
}

export function generateSku(productName: string, attributes: IVariantAttributes): string {
  const prefix = productName
    .replace(/[^a-zA-Z0-9\s]/g, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w.slice(0, 3).toUpperCase())
    .join('-') || 'ITM';

  const sizePart = attributes.size ? attributes.size.replace(/[^a-zA-Z0-9]/g, '').slice(0, 4).toUpperCase() : '';
  const colorPart = attributes.color ? attributes.color.replace(/[^a-zA-Z0-9]/g, '').slice(0, 3).toUpperCase() : '';
  const randomSuffix = crypto.randomBytes(2).toString('hex').toUpperCase();

  return [prefix, colorPart, sizePart, randomSuffix].filter(Boolean).join('-');
}

export function formatBillDatePrefix(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `INV-${y}${m}${d}`;
}

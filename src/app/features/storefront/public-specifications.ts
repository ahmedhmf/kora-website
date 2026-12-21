import labels from './public-specification-labels.json';
import type { PublicSpecification, StoreLocale } from './storefront.models';

// Keep the public view bounded and use local labels, not arbitrary API labels.
export function publicSpecifications(raw: unknown, locale: StoreLocale): PublicSpecification[] {
  if (!Array.isArray(raw)) return [];
  return Object.entries(labels).flatMap(([key, text]) => {
    const matches = raw.filter(row => row && typeof row === 'object' && row.key === key);
    if (matches.length !== 1) return [];
    const value = matches[0].value;
    if (typeof value !== 'string' || value.length > 300 || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(value) || !value.trim()) return [];
    return [{key, label:text[locale], value:value.trim()}];
  });
}

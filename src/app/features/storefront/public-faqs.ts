import questions from './public-faq-questions.json';
import type { PublicFaq, StoreLocale } from './storefront.models';

// Accept only curated topics, fixed localized questions and bounded plain-text answers.
export function publicFaqs(raw: unknown, locale: StoreLocale): PublicFaq[] {
  if (!Array.isArray(raw)) return [];
  return Object.entries(questions).flatMap(([key, text]) => {
    const matches = raw.filter(row => row && typeof row === 'object' && row.key === key);
    if (matches.length !== 1) return [];
    const answer = matches[0].answer;
    if (typeof answer !== 'string' || answer.length > 1000 || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(answer) || !answer.trim()) return [];
    return [{key, question:text[locale], answer:answer.trim()}];
  });
}

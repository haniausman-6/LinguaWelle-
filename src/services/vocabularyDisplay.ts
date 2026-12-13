import type { FlashcardItem } from '../types.ts';

export const withoutArticle = (word: string) => word.replace(/^(der|die|das)\s+/i, '').trim();

export function germanWordLabel(card: Pick<FlashcardItem, 'german' | 'article'>): string {
  return card.article ? `${card.article} ${withoutArticle(card.german)}` : card.german;
}

/** Stable choices avoid moving answers when the card re-renders after a tap. */
export function stableOptions(correct: string, candidates: string[], seed: string): string[] {
  let state = Array.from(seed).reduce((hash, letter) => Math.imul(hash ^ letter.charCodeAt(0), 16777619), 2166136261) >>> 0;
  const shuffle = (values: string[]) => {
    const result = [...values];
    for (let i = result.length - 1; i > 0; i--) {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      const j = state % (i + 1);
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  };
  const alternatives = [...new Set(candidates)].filter(value => value && value.toLowerCase() !== correct.toLowerCase());
  return shuffle([correct, ...shuffle(alternatives).slice(0, 3)]);
}

export function vocabularySentenceParts(sentence: string, word: string): { text: string; blank: boolean }[] {
  const target = withoutArticle(word);
  if (!target) return [{ text: sentence, blank: false }];
  const escaped = target.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return sentence.split(new RegExp(`(${escaped})`, 'gi')).filter(Boolean)
    .map(text => ({ text, blank: text.toLocaleLowerCase('de') === target.toLocaleLowerCase('de') }));
}

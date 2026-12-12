import type { Page } from 'playwright';
import nspell from 'nspell';
import dictionaryEn from 'dictionary-en';
import dictionaryEnGb from 'dictionary-en-gb';
import type { CheckResult, Viewport } from '../types/domain.js';
import { makeEvidence } from '../browser/evidence.js';

interface SpellChecker {
  correct(word: string): boolean;
  suggest(word: string): string[];
}

let us: SpellChecker | undefined;
let gb: SpellChecker | undefined;

function dictionaries(): { us: SpellChecker; gb: SpellChecker } {
  if (!us) us = nspell(dictionaryEn) as SpellChecker;
  if (!gb) gb = nspell(dictionaryEnGb) as SpellChecker;
  return { us, gb };
}

// Brand, product and storefront terms that a general dictionary will not know.
const ALLOW = new Set(
  [
    'shopify',
    'monarc',
    'cinch',
    'hdt',
    'quickview',
    'quickbuy',
    'backpacks',
    'luggage',
    'accessories',
    'jewellery',
    'personalisation',
    'customisation',
    'faqs',
    'faq',
    'wishlist',
    'carousel',
    'marquee',
    'slideshow',
    'testimonials',
    'instagram',
    'tiktok',
    'youtube',
    'facebook',
    'pinterest',
    'paypal',
    'klarna',
    'applepay',
    'googlepay',
    'soldout',
    'preorder',
    'restock',
    'newsletter',
    'subscribe',
    'unsubscribe',
    'sizeguide',
    'giftcard',
    'storefront',
    'subheading',
    'rolltop',
    'cinchgear'
  ].map((word) => word.toLowerCase())
);

function isCorrect(word: string): boolean {
  const dicts = dictionaries();
  const lower = word.toLowerCase();
  return dicts.us.correct(word) || dicts.gb.correct(word) || dicts.us.correct(lower) || dicts.gb.correct(lower);
}

function suggestions(word: string): string[] {
  const dicts = dictionaries();
  return [...dicts.us.suggest(word), ...dicts.gb.suggest(word)];
}

/**
 * Lightweight dictionary pass over visible storefront copy. This is advisory:
 * brand/product names and deliberate British spellings are allowed, and every
 * result says it may need review.
 */
export async function checkSpelling(
  page: Page,
  pageId: string,
  viewport: Viewport
): Promise<CheckResult[]> {
  const samples = await page.evaluate(() => {
    const out: Array<{ selector: string; text: string }> = [];
    const seen = new Set<string>();
    const elements = Array.from(
      document.querySelectorAll('h1,h2,h3,h4,h5,h6,p,li,button,a,label')
    );
    for (const el of elements) {
      const html = el as HTMLElement;
      if (html.getClientRects().length === 0) continue;
      const text = (html.innerText || '').replace(/\s+/g, ' ').trim();
      if (!text || text.length < 3 || seen.has(text)) continue;
      seen.add(text);
      const selector =
        el.tagName.toLowerCase() +
        (el.id ? `#${el.id}` : '') +
        (html.className && typeof html.className === 'string'
          ? `.${html.className.trim().split(/\s+/).slice(0, 2).join('.')}`
          : '');
      out.push({ selector, text: text.slice(0, 300) });
      if (out.length >= 300) break;
    }
    return out;
  });

  const issues = new Map<
    string,
    { selector: string; text: string; word: string; suggestion?: string }
  >();
  let wordsChecked = 0;

  for (const sample of samples) {
    const words = sample.text.match(/[\p{L}][\p{L}'-]{2,}/gu) ?? [];
    for (const raw of words) {
      // Hyphenated compounds are checked part by part so "all-terrain" passes
      // while a typo like "Colection-sale" is still caught.
      for (const rawPart of raw.split('-')) {
        const word = rawPart.replace(/^[-']+|[-']+$/g, '');
        if (word.length < 3) continue;
        if (/^[A-Z0-9]{2,}$/.test(word)) continue;
        const lower = word.toLowerCase();
        if (ALLOW.has(lower)) continue;
        wordsChecked += 1;
        if (isCorrect(word)) continue;
        if (!issues.has(lower)) {
          issues.set(lower, {
            selector: sample.selector,
            text: sample.text,
            word,
            suggestion: suggestions(word)[0]
          });
        }
      }
    }
  }

  if (issues.size === 0) {
    return [
      {
        id: `${pageId}-typography-spelling`,
        checkId: 'typography.spelling',
        pageId,
        status: 'pass',
        title: 'No spelling issues detected',
        expected: 'Known words',
        actual: `${wordsChecked} words checked`,
        evidence: [
          makeEvidence('dom', { selector: 'document', property: 'spelling', wordsChecked }, { viewport })
        ],
        standardRef: 'https://www.merriam-webster.com/',
        severity: 'minor'
      }
    ];
  }

  return Array.from(issues.values()).map((issue, index) => ({
    id: `${pageId}-typography-spelling-${index}`,
    checkId: 'typography.spelling',
    pageId,
    status: 'fail',
    title: `Possible spelling error: "${issue.word}"`,
    expected: issue.suggestion ? `Did you mean "${issue.suggestion}"?` : 'Known word',
    actual: issue.word,
    evidence: [
      makeEvidence(
        'dom',
        {
          selector: issue.selector,
          property: 'spelling',
          word: issue.word,
          suggestion: issue.suggestion,
          text: issue.text
        },
        { viewport }
      )
    ],
    standardRef: 'https://www.merriam-webster.com/',
    severity: 'minor'
  }));
}
import path from 'node:path';
import type { Finding, Severity } from '../types/domain.js';

export interface FindingGroup {
  key: string;
  title: string;
  checkId: string;
  checkIds: string[];
  severity: Severity;
  category: string;
  count: number;
  viewports: string[];
  pageIds: string[];
  componentKey: string;
  findings: Finding[];
}

const SEVERITY_ORDER: Record<Severity, number> = { blocker: 3, major: 2, minor: 1 };

function compact(selector: string): string {
  return selector
    .replace(/:nth-(?:of-type|child)\([^)]*\)/g, '')
    .replace(/\[[^\]]*\]/g, '')
    .replace(/^body\s*>\s*/, '')
    .replace(/^main\s*>\s*/, '')
    .trim();
}

function signature(finding: Finding): string {
  const base = finding.location.componentKey || finding.location.selector || '';
  const cleaned = compact(base).split(' > ').slice(-2).join(' > ');
  return cleaned || finding.checkId;
}

function colorPair(finding: Finding): { fg: string; bg: string; ratio: string } | undefined {
  const match = String(finding.actual ?? '').match(
    /contrast of ([0-9.]+).*foreground color: (#[0-9a-f]+), background color: (#[0-9a-f]+)/i
  );
  return match ? { ratio: match[1], fg: match[2], bg: match[3] } : undefined;
}

function imageSrc(finding: Finding, overrides?: Map<string, string>): string | undefined {
  const override = overrides?.get(finding.id);
  if (override) return override;
  const axeHtml = (finding.evidence?.[0]?.content as Record<string, any> | undefined)?.node?.html ?? '';
  const match = `${String(finding.actual ?? '')} ${axeHtml}`.match(/src="([^"\s]+)/);
  const src = match?.[1]?.replace(/&amp;/g, '&');
  return src && !src.includes('...') ? src : undefined;
}

function classSignature(finding: Finding): string {
  const match = String(finding.actual ?? '').match(/class="([^"]+)"/);
  if (match) return match[1].split(/\s+/).filter(Boolean).slice(0, 2).join('.');
  return signature(finding);
}

function isCollectionAria(finding: Finding): boolean {
  const haystack = `${finding.location.selector ?? ''} ${finding.actual ?? ''} ${JSON.stringify(
    finding.evidence ?? []
  )}`;
  return /hdt-collections|collection/i.test(haystack);
}

function rootKey(finding: Finding, srcOverrides?: Map<string, string>): string {
  const id = finding.checkId;
  if (id === 'a11y.color-contrast') {
    const pair = colorPair(finding);
    if (pair) return `contrast:${pair.fg}:${pair.bg}`;
  }
  if (id === 'dom-w3c.img-alt' || id === 'a11y.image-alt') {
    const src = imageSrc(finding, srcOverrides);
    if (src) return `image-alt:${src}`;
  }
  if (id === 'dom-w3c.empty-href') return `empty-href:${classSignature(finding)}`;
  if (id === 'a11y.aria-required-parent' || id === 'a11y.aria-required-children' || id === 'a11y.listitem') {
    return `aria-structure:${isCollectionAria(finding) ? 'collection' : signature(finding)}`;
  }
  if (id === 'a11y.scrollable-region-focusable') return `scrollable:${signature(finding)}`;
  if (id === 'a11y.button-name') return `button-name:${signature(finding)}`;
  if (id === 'a11y.target-size') return `target-size:${signature(finding)}`;
  if (id === 'a11y.frame-title') return `frame-title:${signature(finding)}`;
  return `${id}:${signature(finding)}`;
}

function humanize(value: string): string {
  const text = value
    .replace(/[\[\]"']/g, ' ')
    .replace(/^[.#]/, '')
    .replace(/[._-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return text.length > 64 ? `${text.slice(0, 61)}…` : text || 'component';
}

function occurrenceKey(finding: Finding, srcOverrides?: Map<string, string>): string {
  if (finding.checkId === 'a11y.image-alt' || finding.checkId === 'dom-w3c.img-alt') {
    return `${imageSrc(finding, srcOverrides) ?? finding.location.selector ?? finding.id}|${finding.location.viewport.name}`;
  }
  return `${finding.location.selector ?? finding.id}|${finding.location.viewport.name}`;
}

function titleFor(key: string, findings: Finding[], srcOverrides?: Map<string, string>): string {
  const representative = findings[0];
  if (key.startsWith('contrast:')) {
    const pair = colorPair(representative);
    return pair
      ? `${representative.title} — ${pair.fg} on ${pair.bg} (${pair.ratio}:1)`
      : representative.title;
  }
  if (key.startsWith('image-alt:')) {
    const src = imageSrc(representative, srcOverrides);
    const file = src ? path.posix.basename(src.split('?')[0]) : 'image';
    return `Missing image alt — ${file}`;
  }
  if (key.startsWith('empty-href:')) {
    const cls = key.slice('empty-href:'.length).toLowerCase();
    if (cls.includes('collection')) return 'Empty href — collection media links';
    if (cls.includes('btn') || cls.includes('button')) return 'Empty href — call-to-action buttons';
    return `Empty href — ${humanize(cls)}`;
  }
  if (key.startsWith('aria-structure:')) {
    return key.endsWith(':collection')
      ? 'Collection carousel ARIA structure'
      : `ARIA structure — ${humanize(key.slice('aria-structure:'.length))}`;
  }
  if (key.startsWith('scrollable:')) {
    return `Scrollable region not keyboard focusable — ${humanize(key.slice('scrollable:'.length))}`;
  }
  if (key.startsWith('button-name:')) {
    return `Unnamed icon button — ${humanize(key.slice('button-name:'.length))}`;
  }
  if (key.startsWith('target-size:')) {
    return `Touch target below 24px — ${humanize(key.slice('target-size:'.length))}`;
  }
  return representative.title;
}

export function groupFindings(findings: Finding[]): FindingGroup[] {
  // Axe truncates node.html, so its image src can be "//cdn/...". Pair each
  // axe image-alt finding with the DOM check's full src in page/viewport order.
  const srcOverrides = new Map<string, string>();
  const byPageViewport = new Map<string, Finding[]>();
  for (const finding of findings) {
    const key = `${finding.pageId}|${finding.location.viewport.name}`;
    const bucket = byPageViewport.get(key) ?? [];
    bucket.push(finding);
    byPageViewport.set(key, bucket);
  }
  for (const bucket of byPageViewport.values()) {
    const dom = bucket.filter((f) => f.checkId === 'dom-w3c.img-alt');
    const axe = bucket.filter((f) => f.checkId === 'a11y.image-alt');
    for (let i = 0; i < Math.min(dom.length, axe.length); i++) {
      const src = imageSrc(dom[i]);
      if (src) srcOverrides.set(axe[i].id, src);
    }
  }

  const buckets = new Map<string, Finding[]>();
  for (const finding of findings) {
    const key = rootKey(finding, srcOverrides);
    const bucket = buckets.get(key) ?? [];
    bucket.push(finding);
    buckets.set(key, bucket);
  }

  const groups: FindingGroup[] = [];
  for (const [key, bucket] of buckets) {
    const severity = bucket.reduce<Severity>(
      (highest, f) => (SEVERITY_ORDER[f.severity] > SEVERITY_ORDER[highest] ? f.severity : highest),
      'minor'
    );
    const occurrences = new Set(bucket.map((f) => occurrenceKey(f, srcOverrides)));
    groups.push({
      key,
      title: titleFor(key, bucket, srcOverrides),
      checkId: bucket[0].checkId,
      checkIds: Array.from(new Set(bucket.map((f) => f.checkId))),
      severity,
      category: bucket[0].category,
      count: occurrences.size,
      viewports: Array.from(new Set(bucket.map((f) => f.location.viewport.name))).sort(),
      pageIds: Array.from(new Set(bucket.map((f) => f.pageId))),
      componentKey: signature(bucket[0]),
      findings: bucket
    });
  }

  return groups.sort(
    (a, b) =>
      SEVERITY_ORDER[b.severity] - SEVERITY_ORDER[a.severity] ||
      b.count - a.count ||
      a.title.localeCompare(b.title)
  );
}
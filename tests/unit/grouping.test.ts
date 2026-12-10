import { describe, it, expect } from 'vitest';
import { groupFindings } from '../../src/report/grouping.js';
import type { Finding } from '../../src/types/domain.js';

const desktop = { width: 1440, height: 900, name: 'desktop' as const };
const mobile = { width: 390, height: 844, name: 'mobile' as const };

function finding(overrides: Partial<Finding>): Finding {
  return {
    id: 'F-home-test-00000000',
    sessionId: 's',
    pageId: 'home',
    checkId: 'a11y.color-contrast',
    category: 'a11y',
    title: 'Insufficient text contrast',
    location: { selector: '.price', componentKey: '.price', viewport: desktop },
    expected: '4.5:1',
    actual: 'insufficient color contrast of 4.45 (foreground color: #e92222, background color: #ffffff)',
    evidence: [],
    standardRef: 'https://www.w3.org/TR/WCAG22/',
    severity: 'major',
    status: 'open',
    history: [],
    createdAt: '2026-12-10T00:00:00.000Z',
    updatedAt: '2026-12-10T00:00:00.000Z',
    ...overrides
  } as Finding;
}

describe('finding grouping', () => {
  it('groups the same contrast pair across viewports', () => {
    const groups = groupFindings([
      finding({ id: 'a', location: { selector: '.price', viewport: desktop } }),
      finding({ id: 'b', location: { selector: '.price', viewport: mobile } })
    ]);
    expect(groups).toHaveLength(1);
    expect(groups[0].count).toBe(2);
    expect(groups[0].viewports.sort()).toEqual(['desktop', 'mobile']);
    expect(groups[0].title).toContain('#e92222');
  });

  it('merges dom-w3c.img-alt and a11y.image-alt for the same image', () => {
    const groups = groupFindings([
      finding({
        id: 'dom',
        checkId: 'dom-w3c.img-alt',
        title: 'Image missing alt attribute',
        location: { selector: 'main > img:nth-of-type(1)', componentKey: 'img', viewport: desktop },
        actual: '<img src="//cdn/shop/files/1.png" width="800">',
        severity: 'major'
      }),
      finding({
        id: 'axe',
        checkId: 'a11y.image-alt',
        title: 'Images must have alternate text',
        location: { selector: '.hero > img', componentKey: 'img', viewport: desktop },
        actual: 'Element does not have an alt attribute',
        evidence: [
          {
            type: 'axe',
            content: { node: { html: '<img src="//cdn/shop/files/1.png" width="800">' } },
            capturedAt: '2026-12-10T00:00:00.000Z'
          }
        ],
        severity: 'major'
      })
    ]);
    expect(groups).toHaveLength(1);
    expect(groups[0].checkIds.sort()).toEqual(['a11y.image-alt', 'dom-w3c.img-alt']);
    expect(groups[0].count).toBe(1);
    expect(groups[0].title).toContain('1.png');
  });

  it('groups empty hrefs from the same component template', () => {
    const groups = groupFindings([
      finding({
        id: 'a',
        checkId: 'dom-w3c.empty-href',
        title: 'Anchor with empty href',
        location: {
          selector: 'section:nth-of-type(2) > a.hdt-collection-list__media:nth-of-type(1)',
          componentKey: '.hdt-collection-list__media',
          viewport: desktop
        },
        actual: '<a href="" class="hdt-collection-list__media">',
        severity: 'major'
      }),
      finding({
        id: 'b',
        checkId: 'dom-w3c.empty-href',
        title: 'Anchor with empty href',
        location: {
          selector: 'section:nth-of-type(2) > a.hdt-collection-list__media:nth-of-type(2)',
          componentKey: '.hdt-collection-list__media',
          viewport: mobile
        },
        actual: '<a href="" class="hdt-collection-list__media">',
        severity: 'major'
      })
    ]);
    expect(groups).toHaveLength(1);
    expect(groups[0].count).toBe(2);
  });

  it('keeps unrelated checks separate and uses the highest severity', () => {
    const groups = groupFindings([
      finding({ id: 'a', checkId: 'a11y.color-contrast', severity: 'major' }),
      finding({
        id: 'b',
        checkId: 'a11y.keyboard',
        title: 'Keyboard trap',
        severity: 'blocker',
        location: { selector: 'document', viewport: desktop }
      })
    ]);
    expect(groups).toHaveLength(2);
    expect(groups.find((g) => g.checkId === 'a11y.keyboard')?.severity).toBe('blocker');
  });
});
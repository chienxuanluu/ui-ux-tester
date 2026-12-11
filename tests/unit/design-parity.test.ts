import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { chromium, type Browser, type Page } from 'playwright';
import { checkDesignParity } from '../../src/design/parity.js';
import type { DesignContext } from '../../src/design/compare.js';

const viewport = { width: 1440, height: 900, name: 'desktop' as const };

function design(overrides: Partial<DesignContext['sections']> = {}): DesignContext {
  return {
    source: 'manual',
    values: {},
    fallbackUsed: false,
    ref: 'figma://file/node',
    sections: {
      hero: {
        name: 'Hero section',
        selector: '#shopify-section-hero',
        elements: {
          heading: {
            selector: 'h1',
            expected: {
              fontFamily: 'Arial',
              fontSize: '32px',
              fontWeight: '700',
              lineHeight: '1.2',
              color: '#000000',
              paddingTop: '24px'
            }
          }
        }
      },
      ...overrides
    }
  };
}

describe('section-level design parity', () => {
  let browser: Browser;
  let page: Page;

  beforeAll(async () => {
    browser = await chromium.launch();
    page = await browser.newPage({ viewport });
    await page.setContent(`
      <section id="shopify-section-hero" style="padding-top:24px">
        <h1 style="font-family:Arial, sans-serif;font-size:32px;font-weight:700;line-height:1.2;color:#000000;padding-top:24px">
          Hello
        </h1>
      </section>
    `);
  });

  afterAll(async () => {
    await browser.close();
  });

  it('scores a matching section at 100%', async () => {
    const out = await checkDesignParity(page, 'home', viewport, design());
    expect(out.sections).toHaveLength(1);
    expect(out.sections[0].score).toBe(100);
    expect(out.sections[0].matched).toBe(6);
    expect(out.sections[0].diffs).toHaveLength(0);
    expect(out.results.every((r) => r.status === 'pass')).toBe(true);
  });

  it('reports property-level diffs and a score below 100', async () => {
    const out = await checkDesignParity(
      page,
      'home',
      viewport,
      design({
        hero: {
          name: 'Hero section',
          selector: '#shopify-section-hero',
          elements: {
            heading: {
              selector: 'h1',
              expected: {
                fontFamily: 'Assistant',
                fontSize: '40px',
                fontWeight: '600',
                lineHeight: '1.4',
                color: '#111111',
                paddingTop: '40px'
              }
            }
          }
        }
      })
    );
    expect(out.sections[0].score).toBe(0);
    expect(out.sections[0].diffs.length).toBe(6);
    const text = out.sections[0].diffs.map((d) => String(d.expected) + String(d.actual)).join(' ');
    expect(text).toContain('Assistant');
    expect(text).toContain('40px');
  });

  it('uses per-viewport expected values', async () => {
    const base = design();
    const out = await checkDesignParity(page, 'home', viewport, {
      ...base,
      sections: {
        hero: {
          name: 'Hero section',
          selector: '#shopify-section-hero',
          viewports: {
            desktop: { elements: { heading: { selector: 'h1', expected: { fontSize: '32px' } } } },
            mobile: { elements: { heading: { selector: 'h1', expected: { fontSize: '20px' } } } }
          }
        }
      }
    });
    expect(out.sections[0].score).toBe(100);

    const mobile = await checkDesignParity(
      page,
      'home',
      { width: 390, height: 844, name: 'mobile' },
      {
        ...base,
        sections: {
          hero: {
            name: 'Hero section',
            selector: '#shopify-section-hero',
            viewports: {
              desktop: { elements: { heading: { selector: 'h1', expected: { fontSize: '32px' } } } },
              mobile: { elements: { heading: { selector: 'h1', expected: { fontSize: '20px' } } } }
            }
          }
        }
      }
    );
    expect(mobile.sections[0].score).toBe(0);
  });

  it('includes live text, target and source file in the result', async () => {
    const out = await checkDesignParity(page, 'home', viewport, {
      ...design(),
      sections: {
        hero: {
          name: 'Hero section',
          selector: '#shopify-section-hero',
          target: 'Homepage desktop',
          sourceFile: 'sections/hero.liquid',
          elements: {
            heading: {
              selector: 'h1',
              expected: { text: 'Hello', fontSize: '32px' }
            }
          }
        }
      }
    });
    const result = out.results[0];
    expect(result.title).toContain('"Hello"');
    expect(result.evidence?.[0].content).toMatchObject({
      text: 'Hello',
      target: 'Homepage desktop',
      sourceFile: 'sections/hero.liquid'
    });
  });

  it('measures the vertical gap to the next section', async () => {
    const spacingPage = await browser.newPage({ viewport });
    await spacingPage.setContent(`
      <section id="shopify-section-a" style="height:100px"></section>
      <section id="shopify-section-b" style="height:50px;margin-top:40px"></section>
    `);
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'uiux-spacing-'));
    const out = await checkDesignParity(
      spacingPage,
      'home',
      viewport,
      {
        ...design(),
        sections: {
          a: {
            name: 'Section A',
            selector: '#shopify-section-a',
            spacingAfter: '40px',
            elements: {}
          }
        }
      },
      { evidenceDir: dir }
    );
    expect(out.sections[0].score).toBe(100);
    expect(out.results[0]).toMatchObject({ expected: '40px', actual: '40px', status: 'pass' });
    const spacingShot = (out.results[0].evidence ?? []).find(
      (evidence) => (evidence.content as Record<string, unknown>).kind === 'section-spacing'
    );
    expect(spacingShot?.path && fs.existsSync(spacingShot.path)).toBe(true);
    fs.rmSync(dir, { recursive: true, force: true });
    await spacingPage.close();
  });

  it('captures live and design section screenshots when provided', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'uiux-design-shots-'));
    const designShot = path.join(dir, 'design.png');
    // 1x1 transparent PNG.
    fs.writeFileSync(
      designShot,
      Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl2nWQAAAAASUVORK5CYII=',
        'base64'
      )
    );
    const out = await checkDesignParity(
      page,
      'home',
      viewport,
      {
        ...design(),
        sections: {
          hero: {
            name: 'Hero section',
            selector: '#shopify-section-hero',
            screenshotPath: designShot,
            elements: {}
          }
        }
      },
      { evidenceDir: dir }
    );
    const kinds = (out.results[0].evidence ?? []).map(
      (evidence) => (evidence.content as Record<string, unknown>).kind
    );
    expect(kinds).toContain('section-live');
    expect(kinds).toContain('section-design');
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it('marks a missing section as unknown instead of pass', async () => {
    const out = await checkDesignParity(
      page,
      'home',
      viewport,
      design({
        hero: {
          name: 'Missing',
          selector: '#does-not-exist',
          elements: { heading: { selector: 'h1', expected: { fontSize: '32px' } } }
        }
      })
    );
    expect(out.sections[0].score).toBeUndefined();
    expect(out.results[0].status).toBe('unknown');
  });
});
import fs from 'node:fs';
import path from 'node:path';
import type { Page } from 'playwright';
import type { Catalogue, CheckResult, Viewport } from '../types/domain.js';
import { makeEvidence } from '../browser/evidence.js';
import { normalizePath, type ActionDeclaration, type ActionPlan } from '../config/action-plan.js';

export interface ActionsCheckOptions {
  actions: ActionPlan;
  pagePath: string;
  evidenceDir?: string;
  viewport: Viewport;
}

const RULE_TRIGGER = 'actions.trigger-missing';
const RULE_NO_EFFECT = 'actions.no-effect';
const RULE_CLOSE = 'actions.close-failed';
const RULE_FOCUS = 'actions.focus-return';

function expectationDescription(action: ActionDeclaration): string {
  const expect = action.expect;
  if (expect.visible) return `${expect.visible} visible`;
  if (expect.hidden) return `${expect.hidden} hidden`;
  if (expect.text) return `${expect.text.selector} matching /${expect.text.matches}/`;
  return 'declared expectation';
}

function evidenceFor(
  action: ActionDeclaration,
  ruleId: string,
  viewport: Viewport,
  observed: Record<string, unknown>,
  shots: string[]
): CheckResult['evidence'] {
  const dom = makeEvidence(
    'dom',
    {
      selector: action.trigger,
      componentKey: `action:${action.id}`,
      property: `${ruleId}.${action.id}`,
      actionId: action.id,
      interaction: action.interaction,
      ...observed
    },
    { viewport, source: 'playwright' }
  );
  const screenshots = shots.map((filePath, index) =>
    makeEvidence(
      'screenshot',
      { kind: index === 0 ? 'action-before' : 'action-after', actionId: action.id, selector: action.trigger },
      { viewport, path: filePath, source: 'playwright' }
    )
  );
  return [...screenshots, dom];
}

export async function checkActions(
  page: Page,
  pageId: string,
  catalogue: Catalogue,
  opts: ActionsCheckOptions
): Promise<CheckResult[]> {
  const pagePath = normalizePath(opts.pagePath);
  const declared = opts.actions.actions.filter((a) => normalizePath(a.page) === pagePath);
  const results: CheckResult[] = [];
  for (const action of declared) {
    results.push(...(await runAction(page, pageId, catalogue, action, opts)));
  }
  return results;
}

async function runAction(
  page: Page,
  pageId: string,
  catalogue: Catalogue,
  action: ActionDeclaration,
  opts: ActionsCheckOptions
): Promise<CheckResult[]> {
  const rule = (id: string) => catalogue.rules.find((r) => r.id === id);
  const viewport = opts.viewport;
  const timeout = action.expect.timeoutMs;
  const shots: string[] = [];

  const result = (
    ruleId: string,
    status: CheckResult['status'],
    expected: string,
    actual: string,
    observed: Record<string, unknown> = {}
  ): CheckResult => ({
    id: `${pageId}-${ruleId}-${action.id}`,
    checkId: ruleId,
    pageId,
    status,
    expected,
    actual,
    evidence: evidenceFor(action, ruleId, viewport, { observed, elapsedMs: observed.elapsedMs ?? null }, shots),
    standardRef: rule(ruleId)?.standard_url ?? 'catalogue:actions',
    severity: rule(ruleId)?.severity ?? 'major'
  });

  const shoot = async (label: 'before' | 'after'): Promise<void> => {
    if (!opts.evidenceDir) return;
    try {
      fs.mkdirSync(opts.evidenceDir, { recursive: true });
      const filePath = path.join(
        opts.evidenceDir,
        `${pageId}-action-${action.id}-${label}.jpg`
      );
      await page.screenshot({ path: filePath, type: 'jpeg', quality: 85 });
      shots.push(filePath);
    } catch {
      // Screenshots are best effort; the DOM evidence still describes the action.
    }
  };

  await shoot('before');

  // Resolve the trigger, allowing theme JavaScript to hydrate it.
  const trigger = page.locator(action.trigger).first();
  let triggerState: 'ok' | 'missing' | 'hidden' | 'disabled' = 'ok';
  try {
    await trigger.waitFor({ state: 'visible', timeout });
  } catch {
    triggerState = (await trigger.count()) === 0 ? 'missing' : 'hidden';
  }
  if (triggerState === 'ok' && !(await trigger.isEnabled().catch(() => false))) {
    triggerState = 'disabled';
  }

  if (triggerState !== 'ok') {
    await shoot('after');
    // Nothing was interacted with, so the page does not need restoring.
    return [
      result(
        RULE_TRIGGER,
        'fail',
        `trigger ${action.trigger} present and enabled`,
        triggerState === 'missing'
          ? `trigger not found: ${action.trigger}`
          : triggerState === 'hidden'
            ? `trigger found but not visible: ${action.trigger}`
            : `trigger found but disabled: ${action.trigger}`,
        { triggerState }
      )
    ];
  }

  const snapshotUrl = page.url();
  const results: CheckResult[] = [
    result(RULE_TRIGGER, 'pass', `trigger ${action.trigger} present and enabled`, 'trigger usable', {
      triggerState: 'ok'
    })
  ];
  let interactionError: string | undefined;
  const startedAt = Date.now();

  try {
    if (action.interaction === 'select') {
      await trigger.selectOption(
        action.by === 'value' ? { value: action.option! } : { label: action.option! },
        { timeout }
      );
    } else {
      await trigger.click({ timeout });
    }
  } catch (err) {
    interactionError = (err as Error).message;
  }

  if (interactionError) {
    await shoot('after');
    const elapsedMs = Date.now() - startedAt;
    results.push(
      result(
        RULE_NO_EFFECT,
        'not_run',
        expectationDescription(action),
        `interaction errored: ${interactionError}`,
        { interactionError, elapsedMs }
      )
    );
    annotateRestore(results, await restore(page, snapshotUrl, timeout));
    return results;
  }

  let expectationMet = false;
  let elapsedMs = 0;
  try {
    expectationMet = await observeExpectation(page, action, timeout);
  } catch {
    expectationMet = false;
  } finally {
    elapsedMs = Date.now() - startedAt;
  }

  await shoot('after');

  if (!expectationMet) {
    results.push(
      result(
        RULE_NO_EFFECT,
        'fail',
        expectationDescription(action),
        `expected ${expectationDescription(action)} not observed after ${elapsedMs}ms`,
        { elapsedMs, observed: false }
      )
    );
  } else {
    results.push(
      result(RULE_NO_EFFECT, 'pass', expectationDescription(action), expectationDescription(action), {
        elapsedMs,
        observed: true
      })
    );
  }

  const closeTarget = action.expect.visible;
  if (action.close && expectationMet) {
    let closed = true;
    if (expectationMet) {
      try {
        if (action.close.key) await page.keyboard.press(action.close.key);
        else if (action.close.click) await page.locator(action.close.click).first().click({ timeout });
        if (closeTarget) {
          await page.locator(closeTarget).first().waitFor({ state: 'hidden', timeout });
        }
      } catch {
        closed = false;
      }
    }
    results.push(
      closed
        ? result(RULE_CLOSE, 'pass', 'close step hides the opened element', 'closed', { elapsedMs })
        : result(
            RULE_CLOSE,
            'fail',
            `close step hides ${closeTarget ?? 'the opened element'}`,
            `element still visible after close step`,
            { elapsedMs, observed: 'still-open' }
          )
    );

    if (action.focusReturn) {
      const focusBack = await focusReturned(page, action.trigger).catch(() => false);
      results.push(
        focusBack
          ? result(RULE_FOCUS, 'pass', `focus returns to ${action.trigger}`, 'focus returned', { elapsedMs })
          : result(
              RULE_FOCUS,
              'fail',
              `focus returns to ${action.trigger}`,
              'focus not returned to the trigger',
              { elapsedMs, observed: 'focus-elsewhere' }
            )
      );
    }
  }

  annotateRestore(results, await restore(page, snapshotUrl, timeout));
  return results;
}

async function observeExpectation(
  page: Page,
  action: ActionDeclaration,
  timeout: number
): Promise<boolean> {
  const expect = action.expect;
  if (expect.visible) {
    await page.locator(expect.visible).first().waitFor({ state: 'visible', timeout });
    return true;
  }
  if (expect.hidden) {
    await page.locator(expect.hidden).first().waitFor({ state: 'hidden', timeout });
    return true;
  }
  if (expect.text) {
    const { selector, matches } = expect.text;
    await page.waitForFunction(
      ({ selector, source }) => {
        const el = document.querySelector(selector);
        if (!el) return false;
        return new RegExp(source).test(el.textContent ?? '');
      },
      { selector, source: matches },
      { timeout }
    );
    return true;
  }
  return false;
}

async function focusReturned(page: Page, triggerSelector: string): Promise<boolean> {
  return page.evaluate((selector) => {
    const active = document.activeElement;
    const trigger = document.querySelector(selector);
    if (!trigger) return false;
    return active === trigger || trigger.contains(active);
  }, triggerSelector);
}

async function restore(page: Page, url: string, timeout: number): Promise<boolean> {
  if (page.isClosed()) return true;
  try {
    await page.goto(url, { waitUntil: 'load', timeout });
    return true;
  } catch {
    return false;
  }
}

function annotateRestore(results: CheckResult[], restored: boolean): void {
  if (restored) return;
  for (const result of results) {
    for (const evidence of result.evidence ?? []) {
      if (evidence.type === 'dom' && evidence.content && typeof evidence.content === 'object') {
        (evidence.content as Record<string, unknown>).restoreFailed = true;
      }
    }
  }
}
import fs from 'node:fs';
import { z } from 'zod';

const selector = z.string().min(1);

const closeSchema = z
  .object({
    key: z.string().min(1).optional(),
    click: selector.optional()
  })
  .strict()
  .superRefine((value, ctx) => {
    const kinds = Number(Boolean(value.key)) + Number(Boolean(value.click));
    if (kinds !== 1) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'close requires exactly one of key or click'
      });
    }
  });

const expectationSchema = z
  .object({
    visible: selector.optional(),
    hidden: selector.optional(),
    text: z
      .object({ selector, matches: z.string().min(1) })
      .strict()
      .optional(),
    timeoutMs: z.number().int().min(200).max(30000).default(3000)
  })
  .strict()
  .superRefine((value, ctx) => {
    const kinds = Number(Boolean(value.visible)) + Number(Boolean(value.hidden)) + Number(Boolean(value.text));
    if (kinds !== 1) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'exactly one expectation kind is required: visible, hidden, or text'
      });
    }
    if (value.text) {
      try {
        new RegExp(value.text.matches);
      } catch {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['text', 'matches'],
          message: 'expect.text.matches must be a valid regular expression'
        });
      }
    }
  });

const actionSchema = z
  .object({
    id: z.string().regex(/^[a-z0-9][a-z0-9-]*$/, 'id must be kebab-case'),
    page: z.string().regex(/^\/.*/, 'page must start with /'),
    trigger: selector,
    interaction: z.enum(['click', 'select']).default('click'),
    option: z.string().min(1).optional(),
    by: z.enum(['label', 'value']).optional(),
    expect: expectationSchema,
    close: closeSchema.optional(),
    focusReturn: z.boolean().default(false)
  })
  .strict()
  .superRefine((value, ctx) => {
    if (value.interaction === 'select') {
      if (!value.option) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['option'],
          message: 'interaction select requires option'
        });
      }
    } else {
      if (value.option !== undefined) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['option'],
          message: 'option is only allowed when interaction is select'
        });
      }
      if (value.by !== undefined) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['by'],
          message: 'by is only allowed when interaction is select'
        });
      }
    }
    if (value.focusReturn && !value.close) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['focusReturn'],
        message: 'focusReturn requires a close step'
      });
    }
  })
  .transform((value) => ({ ...value, by: value.by ?? ('label' as const) }));

const planSchema = z
  .object({
    version: z.literal(1),
    actions: z.array(actionSchema)
  })
  .strict();

export type ActionClose = z.infer<typeof closeSchema>;
export type ActionExpectation = z.infer<typeof expectationSchema>;
export type ActionDeclaration = z.infer<typeof actionSchema>;
export type ActionPlan = z.infer<typeof planSchema>;

function formatIssues(error: z.ZodError): string {
  return error.issues
    .map((issue) => {
      const where = issue.path.length ? issue.path.join('.') : '(root)';
      return `${where}: ${issue.message}`;
    })
    .join('; ');
}

export function parseActionPlan(raw: unknown): ActionPlan {
  let plan: ActionPlan;
  try {
    plan = planSchema.parse(raw);
  } catch (err) {
    if (err instanceof z.ZodError) {
      throw new Error(`Invalid action plan: ${formatIssues(err)}`);
    }
    throw err;
  }
  const seen = new Set<string>();
  for (const action of plan.actions) {
    if (seen.has(action.id)) {
      throw new Error(`Invalid action plan: duplicate action id "${action.id}"`);
    }
    seen.add(action.id);
  }
  return plan;
}

export function loadActionPlan(filePath: string): ActionPlan {
  let raw: unknown;
  try {
    raw = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch (err) {
    throw new Error(`Cannot read action plan ${filePath}: ${(err as Error).message}`);
  }
  return parseActionPlan(raw);
}

/** One page-path spelling: leading slash, no duplicate or trailing slashes. */
export function normalizePath(value: string): string {
  const trimmed = value.trim();
  const withLeading = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  const collapsed = withLeading.replace(/\/{2,}/g, '/');
  return collapsed === '/' ? '/' : collapsed.replace(/\/+$/, '');
}

export function assertPlanPages(plan: ActionPlan, pages: string[]): void {
  const configured = new Set(pages.map(normalizePath));
  for (const action of plan.actions) {
    if (!configured.has(normalizePath(action.page))) {
      throw new Error(
        `Action plan page not configured: ${action.page} (action "${action.id}"). ` +
          `Add it to --pages or fix the plan.`
      );
    }
  }
}
import type { ThemeMap } from './theme-map.js';

export interface DesignContextSummary {
  source?: string;
  values?: Record<string, string>;
  screenshotPath?: string;
  fallbackUsed?: boolean;
}

export interface PreflightInput {
  map: ThemeMap;
  previewUrl?: string;
  environment?: string;
  pages: string[];
  viewports: string[];
  figmaRef?: string;
  designContext?: DesignContextSummary;
  storePasswordPresent?: boolean;
}

export interface PreflightIssue {
  code: string;
  severity: 'error' | 'warning';
  message: string;
  action: string;
}

export interface PreflightResult {
  ready: boolean;
  issues: PreflightIssue[];
}

function typographyValues(context?: DesignContextSummary): boolean {
  const values = context?.values ?? {};
  return Object.keys(values).some((key) => /^typography\.|font|line-height|line_height/i.test(key));
}

function mobileDesignEvidence(context?: DesignContextSummary): boolean {
  if (!context) return false;
  const values = context.values ?? {};
  if (Object.keys(values).some((key) => /mobile|390|375|414/i.test(key))) return true;
  return /mobile|390|375|414/i.test(context.screenshotPath ?? '');
}

/** Validate that the tester gave enough input to make the selected scope meaningful. */
export function checkPreflight(input: PreflightInput): PreflightResult {
  const issues: PreflightIssue[] = [];

  if (!input.previewUrl && !input.environment) {
    issues.push({
      code: 'missing-preview',
      severity: 'error',
      message: 'No preview source (URL or shopify.theme.toml environment).',
      action: 'Provide --preview-url or --environment <name>.'
    });
  }
  if (!input.pages.length) {
    issues.push({
      code: 'missing-pages',
      severity: 'error',
      message: 'No pages selected.',
      action: 'Choose at least one page (home, collection, product, page/...).'
    });
  }
  if (!input.viewports.length) {
    issues.push({
      code: 'missing-viewports',
      severity: 'error',
      message: 'No viewports selected.',
      action: 'Select desktop and/or mobile.'
    });
  }
  if (!input.map.templateFile) {
    issues.push({
      code: 'template-missing',
      severity: 'error',
      message: `Template for page "${input.pages[0] ?? 'home'}" (${input.map.template}) was not found.`,
      action: `Expected templates/${input.map.template}.json or .liquid under the theme root.`
    });
  }

  const hasDesign = Boolean(input.figmaRef || input.designContext);
  if (!hasDesign) {
    issues.push({
      code: 'missing-design',
      severity: 'warning',
      message: 'No design source. Typography and spacing will be standards/advisory only.',
      action: 'Provide a Figma frame, screenshot export, or manual measurements; otherwise run with --no-design.'
    });
  } else if (!input.designContext) {
    issues.push({
      code: 'design-values-missing',
      severity: 'warning',
      message: 'A Figma link alone has no design values or screenshot attached.',
      action: 'Export the frame screenshot and/or provide typography and spacing values via --design-context.'
    });
  } else {
    if (input.designContext.fallbackUsed) {
      issues.push({
        code: 'design-fallback',
        severity: 'warning',
        message: 'Design context uses a fallback (screenshot/manual); pixel parity is not measured.',
        action: 'Provide design values (font, size, line-height, spacing) if parity is required.'
      });
    }
    if (!typographyValues(input.designContext)) {
      issues.push({
        code: 'typography-values-missing',
        severity: 'warning',
        message: 'Design source has no typography values (font family, size, line-height).',
        action: 'Send the Figma typography spec or define the expected tokens before judging typography.'
      });
    }
  }

  if (input.viewports.includes('mobile')) {
    if (!hasDesign || !mobileDesignEvidence(input.designContext)) {
      issues.push({
        code: 'mobile-design-missing',
        severity: 'warning',
        message: 'Mobile viewport is selected but there is no mobile design frame/screenshot/values.',
        action: 'Provide a 390px Figma frame, mobile screenshot, or mobile measurements; otherwise test mobile against standards only.'
      });
    }
  }

  if (input.environment && input.storePasswordPresent !== true) {
    issues.push({
      code: 'store-password-missing',
      severity: 'warning',
      message: `No storefront password found for environment "${input.environment}".`,
      action: 'Add password to shopify.theme.toml if the preview is password-protected, or use a Chrome profile already signed in.'
    });
  }

  const hasFontSettings = input.map.themeSettings.some(
    (s) => s.type === 'font_picker' || /font|line.?height|size/i.test(s.id)
  );
  if (!hasFontSettings) {
    issues.push({
      code: 'theme-typography-missing',
      severity: 'warning',
      message: 'No font/size/line-height settings found in config/settings_schema.json.',
      action: 'Define typography tokens in the theme or provide the Figma typography spec.'
    });
  }

  return {
    ready: issues.every((issue) => issue.severity !== 'error'),
    issues
  };
}
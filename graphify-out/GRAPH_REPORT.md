# Graph Report - ui-ux-tester  (2026-12-11)

## Corpus Check
- 126 files · ~82,090 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 4 file(s) not represented in the graph (top: (none) 4)

## Summary
- 670 nodes · 1630 edges · 32 communities (26 shown, 6 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 9 edges (avg confidence: 0.66)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `d8a85930`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- dependencies
- render-html.ts
- domain.ts
- domain.ts
- common.sh
- steps
- run.ts
- figma-adapter.ts
- rules
- ajv-formats
- compilerOptions
- steps
- marketplace.json
- vitest
- theme-dev.ts
- devDependencies
- package.json
- scripts
- figma-export.ts
- figma-export.ts
- evidence-capture.ts
- featured-collection.liquid
- settings_schema.json
- theme.liquid
- code.js
- manifest.json
- @eslint/js
- spelling.d.ts
- execa
- html-validate
- nspell
- zod

## God Nodes (most connected - your core abstractions)
1. `vitest` - 37 edges
2. `runCommand()` - 27 edges
3. `renderHtml()` - 25 edges
4. `playwright` - 23 edges
5. `makeEvidence()` - 22 edges
6. `runPageChecks()` - 21 edges
7. `Finding` - 21 edges
8. `Viewport` - 19 edges
9. `CheckResult` - 18 edges
10. `gotoPage()` - 17 edges

## Surprising Connections (you probably didn't know these)
- `CaptureFindingOptions` --references--> `Viewport`  [EXTRACTED]
  src/browser/evidence-capture.ts → src/types/domain.ts
- `DesignSectionReport` --references--> `CheckResult`  [EXTRACTED]
  src/report/render-html.ts → src/types/domain.ts
- `captureFindingEvidence()` --calls--> `makeEvidence()`  [EXTRACTED]
  src/browser/evidence-capture.ts → src/browser/evidence.ts
- `designCheckCommand()` --calls--> `captureFindingEvidence()`  [EXTRACTED]
  src/cli/commands/design-check.ts → src/browser/evidence-capture.ts
- `runCommand()` --calls--> `captureFindingEvidence()`  [EXTRACTED]
  src/cli/commands/run.ts → src/browser/evidence-capture.ts

## Import Cycles
- None detected.

## Communities (32 total, 6 thin omitted)

### Community 0 - "dependencies"
Cohesion: 0.14
Nodes (14): dependencies, ajv@^8.17.1, commander@^12.1.0, dictionary-en@^4.0.0, dictionary-en-gb@^3.0.0, playwright@^1.49.1, smol-toml@^1.3.1, yaml@^2.6.1 (+6 more)

### Community 1 - "render-html.ts"
Cohesion: 0.20
Nodes (25): t(), badge(), checklistHtml(), contentOf(), copyText(), designParity(), designParityHtml(), DesignSectionReport (+17 more)

### Community 2 - "domain.ts"
Cohesion: 0.05
Nodes (51): configSchema, DEFAULT_GROUPS, DEFAULT_VIEWPORTS, SessionConfig, PageRunResult, classSignature(), colorPair(), compact() (+43 more)

### Community 3 - "domain.ts"
Cohesion: 0.07
Nodes (55): playwright, captureScreenshot(), makeEvidence(), scrollGapIntoView(), BrowserInput, axeSeverity(), checkA11y(), checkKeyboardFocus() (+47 more)

### Community 4 - "common.sh"
Cohesion: 0.12
Nodes (32): check-prerequisites.sh script, check_dir(), check_file(), find_specify_root(), format_speckit_command(), get_current_branch(), get_feature_paths(), get_invoke_separator() (+24 more)

### Community 5 - "steps"
Cohesion: 0.06
Nodes (30): args, inputs, integration, spec, default, prompt, type, any (+22 more)

### Community 6 - "run.ts"
Cohesion: 0.07
Nodes (49): BrowserLaunchRequest, BrowserSession, gotoPage(), launchBrowser(), LaunchOptions, newPage(), PageHandle, pageHasPasswordGate() (+41 more)

### Community 7 - "figma-adapter.ts"
Cohesion: 0.19
Nodes (8): BrowserModule, BrowserPolicy, resolveBrowserPolicy(), fallbackDesignContext(), FigmaMcpClient, loadFigmaDesign(), lookupShopifyDev(), ShopifyDevMcpClient

### Community 8 - "rules"
Cohesion: 0.10
Nodes (19): scope, selector, rules, advisory, applicability, evidence_type, expected, group (+11 more)

### Community 10 - "compilerOptions"
Cohesion: 0.12
Nodes (15): compilerOptions, declaration, esModuleInterop, forceConsistentCasingInFileNames, module, moduleResolution, outDir, resolveJsonModule (+7 more)

### Community 11 - "steps"
Cohesion: 0.13
Nodes (14): jobs, test, name, on, pull_request, push, branches, run (+6 more)

### Community 12 - "marketplace.json"
Cohesion: 0.29
Nodes (6): description, name, owner, name, plugins, $schema

### Community 13 - "vitest"
Cohesion: 0.08
Nodes (23): vitest, resolveBrowserChannel(), stateCommand(), evidenceSchema, findingSchema, findingStatus, getContractValidator(), historySchema (+15 more)

### Community 14 - "theme-dev.ts"
Cohesion: 0.20
Nodes (14): formatThemeDevLinks(), available(), kindFromLine(), kindFromUrl(), LABEL_NEEDLES, LABELS, parseThemeDevLinks(), resolveThemeDevLink() (+6 more)

### Community 15 - "devDependencies"
Cohesion: 0.17
Nodes (12): devDependencies, eslint@^9.17.0, prettier@^3.4.2, tsx@^4.19.2, @types/node@^22.10.2, typescript@^5.7.2, vitest@^2.1.8, eslint (+4 more)

### Community 16 - "package.json"
Cohesion: 0.18
Nodes (10): bin, uiux-test, @axe-core/playwright@^4.10.1, description, engines, node, name, type (+2 more)

### Community 17 - "scripts"
Cohesion: 0.29
Nodes (7): scripts, build, dev, format, lint, test, test:watch

### Community 18 - "figma-export.ts"
Cohesion: 0.08
Nodes (43): designImportCommand(), slugify(), figmaExtractCommand(), DesignElementSpec, DesignSectionSpec, chooseTexts(), containerElement(), DesignImportMapping (+35 more)

### Community 19 - "figma-export.ts"
Cohesion: 0.08
Nodes (41): formatMap(), icon(), PagePreflight, preflightCommand(), PreflightReport, ImportOptions, DesignTemplate, DesignTemplateElement (+33 more)

### Community 20 - "evidence-capture.ts"
Cohesion: 0.28
Nodes (10): annotationDetail(), captureFindingEvidence(), CaptureFindingOptions, safeName(), clearMeasureOverlays(), drawGap(), drawSize(), installStyles() (+2 more)

### Community 21 - "featured-collection.liquid"
Cohesion: 0.25
Nodes (5): block.settings.product, section.settings.title, section.settings.heading, section.settings.text, snippets/product-card.liquid

### Community 22 - "settings_schema.json"
Cohesion: 0.40
Nodes (4): settings.body_font, settings.body_size, settings.color_schemes, settings.heading_font

### Community 24 - "code.js"
Cohesion: 0.43
Nodes (6): collectTexts(), componentToHex(), frames, serializeFrame(), solidColor(), textStyle()

### Community 25 - "manifest.json"
Cohesion: 0.25
Nodes (7): api, documentAccess, editorType, id, main, name, ui

### Community 26 - "@eslint/js"
Cohesion: 0.40
Nodes (4): @eslint/js@^9.17.0, typescript-eslint@^8.18.1, @eslint/js, typescript-eslint

### Community 27 - "spelling.d.ts"
Cohesion: 0.33
Nodes (3): dictionary-en, dictionary-en-gb, nspell

## Ambiguous Edges - Review These
- `theme.liquid` → `sections/footer.liquid`  [AMBIGUOUS]
  tests/fixtures/theme/layout/theme.liquid · relation: imports
- `theme.liquid` → `sections/header.liquid`  [AMBIGUOUS]
  tests/fixtures/theme/layout/theme.liquid · relation: imports
- `featured-collection.liquid` → `snippets/product-card.liquid`  [AMBIGUOUS]
  tests/fixtures/theme/sections/featured-collection.liquid · relation: imports

## Knowledge Gaps
- **7 isolated node(s):** `sections/header.liquid`, `sections/footer.liquid`, `snippets/product-card.liquid`, `section.settings.title`, `block.settings.product` (+2 more)
  These have ≤1 connection - possible missing edges. (Counts symbols only; 206 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **6 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `vitest` connect `vitest` to `domain.ts`, `domain.ts`, `run.ts`, `figma-adapter.ts`, `theme-dev.ts`, `devDependencies`, `package.json`, `figma-export.ts`, `figma-export.ts`, `evidence-capture.ts`?**
  _High betweenness centrality (0.108) - this node is a cross-community bridge._
- **What connects `sections/header.liquid`, `sections/footer.liquid`, `snippets/product-card.liquid` to the rest of the system?**
  _7 weakly-connected nodes found - possible missing edges._
- **Should `dependencies` be split into smaller, more focused modules?**
  _Cohesion score 0.14285714285714285 - nodes in this community are weakly interconnected._
- **Why does `playwright` connect `domain.ts` to `dependencies`, `run.ts`, `vitest`, `package.json`, `evidence-capture.ts`?**
  _High betweenness centrality (0.028) - this node is a cross-community bridge._
- **Should `domain.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.05174825174825175 - nodes in this community are weakly interconnected._

### Low-confidence Hints
_AMBIGUOUS edges — the extractor was unsure. Verify before acting on these._

- **What is the exact relationship between `theme.liquid` and `sections/footer.liquid`?**
  _Edge tagged AMBIGUOUS (relation: imports) - confidence is low._
- **What is the exact relationship between `theme.liquid` and `sections/header.liquid`?**
  _Edge tagged AMBIGUOUS (relation: imports) - confidence is low._
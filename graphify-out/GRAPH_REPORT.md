# Graph Report - ui-ux-tester  (2026-12-11)

## Corpus Check
- 140 files · ~96,981 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 4 file(s) not represented in the graph (top: (none) 4)

## Summary
- 719 nodes · 1839 edges · 29 communities (28 shown, 1 thin omitted)
- Extraction: 99% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS · INFERRED: 9 edges (avg confidence: 0.66)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `1c69c16f`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- dependencies
- render-html.ts
- @eslint/js
- domain.ts
- common.sh
- steps
- run.ts
- figma-adapter.ts
- rules
- schema.ts
- compilerOptions
- steps
- marketplace.json
- domain.ts
- theme-dev.ts
- devDependencies
- package.json
- scripts
- figma-export.ts
- figma-export.ts
- parity.ts
- featured-collection.liquid
- settings_schema.json
- theme.liquid
- code.js
- manifest.json
- vitest
- spelling.d.ts
- session-config.ts

## God Nodes (most connected - your core abstractions)
1. `vitest` - 51 edges
2. `playwright` - 30 edges
3. `runCommand()` - 30 edges
4. `renderHtml()` - 26 edges
5. `runPageChecks()` - 24 edges
6. `Finding` - 24 edges
7. `makeEvidence()` - 23 edges
8. `Viewport` - 21 edges
9. `startFixtureServer()` - 21 edges
10. `loadCatalogue()` - 20 edges

## Surprising Connections (you probably didn't know these)
- `run()` --calls--> `checkKeyboardFocus()`  [EXTRACTED]
  tests/integration/keyboard-focus.test.ts → src/checks/a11y-interaction.ts
- `run()` --calls--> `checkDomW3c()`  [EXTRACTED]
  tests/integration/dom-w3c.test.ts → src/checks/dom-w3c.ts
- `runLikeCommand()` --calls--> `runPagesParallel()`  [EXTRACTED]
  tests/integration/run-level-failures.test.ts → src/orchestrator/runner.ts
- `CaptureFindingOptions` --references--> `Viewport`  [EXTRACTED]
  src/browser/evidence-capture.ts → src/types/domain.ts
- `runLikeCommand()` --calls--> `buildPageTasks()`  [EXTRACTED]
  tests/integration/run-level-failures.test.ts → src/cli/commands/run.ts

## Import Cycles
- None detected.

## Communities (29 total, 1 thin omitted)

### Community 0 - "dependencies"
Cohesion: 0.12
Nodes (16): dependencies, @axe-core/playwright@^4.10.1, commander@^12.1.0, dictionary-en-gb@^3.0.0, execa@^9.5.2, nspell@^2.1.5, playwright@^1.49.1, smol-toml@^1.3.1 (+8 more)

### Community 1 - "render-html.ts"
Cohesion: 0.11
Nodes (39): classSignature(), colorPair(), compact(), FindingGroup, groupFindings(), humanize(), imageSrc(), isCollectionAria() (+31 more)

### Community 2 - "@eslint/js"
Cohesion: 0.40
Nodes (4): @eslint/js@^9.17.0, typescript-eslint@^8.18.1, @eslint/js, typescript-eslint

### Community 3 - "domain.ts"
Cohesion: 0.07
Nodes (46): captureScreenshot(), makeEvidence(), axeSeverity(), checkA11y(), checkKeyboardFocus(), FocusInfo, checkDomW3c(), runPageChecks() (+38 more)

### Community 4 - "common.sh"
Cohesion: 0.12
Nodes (32): check-prerequisites.sh script, check_dir(), check_file(), find_specify_root(), format_speckit_command(), get_current_branch(), get_feature_paths(), get_invoke_separator() (+24 more)

### Community 5 - "steps"
Cohesion: 0.06
Nodes (30): args, inputs, integration, spec, default, prompt, type, any (+22 more)

### Community 6 - "run.ts"
Cohesion: 0.08
Nodes (43): BrowserInput, BrowserLaunchRequest, BrowserSession, gotoPage(), installTransformShim(), launchBrowser(), LaunchOptions, newPage() (+35 more)

### Community 7 - "figma-adapter.ts"
Cohesion: 0.19
Nodes (8): BrowserModule, BrowserPolicy, resolveBrowserPolicy(), fallbackDesignContext(), FigmaMcpClient, loadFigmaDesign(), lookupShopifyDev(), ShopifyDevMcpClient

### Community 8 - "rules"
Cohesion: 0.10
Nodes (19): scope, selector, rules, advisory, applicability, evidence_type, expected, group (+11 more)

### Community 9 - "schema.ts"
Cohesion: 0.13
Nodes (15): ajv@^8.17.1, ajv-formats@^3.0.1, zod@^3.24.1, ajv, ajv-formats, zod, evidenceSchema, findingSchema (+7 more)

### Community 10 - "compilerOptions"
Cohesion: 0.12
Nodes (15): compilerOptions, declaration, esModuleInterop, forceConsistentCasingInFileNames, module, moduleResolution, outDir, resolveJsonModule (+7 more)

### Community 11 - "steps"
Cohesion: 0.13
Nodes (14): jobs, test, name, on, pull_request, push, branches, run (+6 more)

### Community 12 - "marketplace.json"
Cohesion: 0.29
Nodes (6): description, name, owner, name, plugins, $schema

### Community 13 - "domain.ts"
Cohesion: 0.07
Nodes (36): PageRunResult, labels, Labels, t(), jaccard(), matchFinding(), MatchResult, tokens() (+28 more)

### Community 14 - "theme-dev.ts"
Cohesion: 0.20
Nodes (14): formatThemeDevLinks(), available(), kindFromLine(), kindFromUrl(), LABEL_NEEDLES, LABELS, parseThemeDevLinks(), resolveThemeDevLink() (+6 more)

### Community 15 - "devDependencies"
Cohesion: 0.14
Nodes (14): devDependencies, eslint@^9.17.0, prettier@^3.4.2, tsx@^4.19.2, @types/node@^22.10.2, typescript@^5.7.2, vitest@^2.1.8, @vitest/coverage-v8@^2.1.9 (+6 more)

### Community 16 - "package.json"
Cohesion: 0.15
Nodes (12): bin, uiux-test, dictionary-en@^4.0.0, html-validate@^9.4.0, description, engines, node, name (+4 more)

### Community 17 - "scripts"
Cohesion: 0.25
Nodes (8): scripts, build, dev, format, lint, test, test:coverage, test:watch

### Community 18 - "figma-export.ts"
Cohesion: 0.08
Nodes (43): designImportCommand(), slugify(), DesignElementSpec, DesignSectionSpec, chooseTexts(), containerElement(), DesignImportMapping, DesignImportResult (+35 more)

### Community 19 - "figma-export.ts"
Cohesion: 0.08
Nodes (41): formatMap(), icon(), PagePreflight, preflightCommand(), PreflightReport, readThemeEnvironment(), ImportOptions, DesignTemplate (+33 more)

### Community 20 - "parity.ts"
Cohesion: 0.13
Nodes (24): annotationDetail(), captureFindingEvidence(), CaptureFindingOptions, captureInner(), hasVisual(), markMissingVisual(), safeName(), clearMeasureOverlays() (+16 more)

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

### Community 26 - "vitest"
Cohesion: 0.08
Nodes (34): playwright, vitest, buildPageTasks(), joinUrl(), mergeFindings(), addPageResult(), createSessionState(), setSessionStatus() (+26 more)

### Community 27 - "spelling.d.ts"
Cohesion: 0.33
Nodes (3): dictionary-en, dictionary-en-gb, nspell

### Community 28 - "session-config.ts"
Cohesion: 0.33
Nodes (4): configSchema, DEFAULT_GROUPS, DEFAULT_VIEWPORTS, SessionConfig

## Ambiguous Edges - Review These
- `theme.liquid` → `sections/footer.liquid`  [AMBIGUOUS]
  tests/fixtures/theme/layout/theme.liquid · relation: imports
- `theme.liquid` → `sections/header.liquid`  [AMBIGUOUS]
  tests/fixtures/theme/layout/theme.liquid · relation: imports
- `featured-collection.liquid` → `snippets/product-card.liquid`  [AMBIGUOUS]
  tests/fixtures/theme/sections/featured-collection.liquid · relation: imports

## Knowledge Gaps
- **7 isolated node(s):** `sections/header.liquid`, `sections/footer.liquid`, `snippets/product-card.liquid`, `section.settings.title`, `block.settings.product` (+2 more)
  These have ≤1 connection - possible missing edges. (Counts symbols only; 226 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **1 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `vitest` connect `vitest` to `render-html.ts`, `domain.ts`, `run.ts`, `figma-adapter.ts`, `domain.ts`, `theme-dev.ts`, `devDependencies`, `package.json`, `figma-export.ts`, `figma-export.ts`, `parity.ts`, `session-config.ts`?**
  _High betweenness centrality (0.134) - this node is a cross-community bridge._
- **What connects `sections/header.liquid`, `sections/footer.liquid`, `snippets/product-card.liquid` to the rest of the system?**
  _7 weakly-connected nodes found - possible missing edges._
- **Should `dependencies` be split into smaller, more focused modules?**
  _Cohesion score 0.125 - nodes in this community are weakly interconnected._
- **Why does `playwright` connect `vitest` to `dependencies`, `domain.ts`, `run.ts`, `package.json`, `parity.ts`?**
  _High betweenness centrality (0.033) - this node is a cross-community bridge._
- **Should `render-html.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.11406423034330011 - nodes in this community are weakly interconnected._

### Low-confidence Hints
_AMBIGUOUS edges — the extractor was unsure. Verify before acting on these._

- **What is the exact relationship between `theme.liquid` and `sections/footer.liquid`?**
  _Edge tagged AMBIGUOUS (relation: imports) - confidence is low._
- **What is the exact relationship between `theme.liquid` and `sections/header.liquid`?**
  _Edge tagged AMBIGUOUS (relation: imports) - confidence is low._
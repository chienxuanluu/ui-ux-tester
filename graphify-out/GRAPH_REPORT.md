# Graph Report - ui-ux-tester  (2026-12-11)

## Corpus Check
- 135 files · ~94,754 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 4 file(s) not represented in the graph (top: (none) 4)

## Summary
- 701 nodes · 1768 edges · 31 communities (25 shown, 6 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 9 edges (avg confidence: 0.68)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `8c2213b4`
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
- ajv-formats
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
- execa
- featured-collection.liquid
- settings_schema.json
- theme.liquid
- code.js
- manifest.json
- vitest
- spelling.d.ts
- html-validate
- nspell
- zod

## God Nodes (most connected - your core abstractions)
1. `vitest` - 46 edges
2. `runCommand()` - 29 edges
3. `playwright` - 28 edges
4. `renderHtml()` - 26 edges
5. `runPageChecks()` - 24 edges
6. `Finding` - 23 edges
7. `makeEvidence()` - 23 edges
8. `Viewport` - 21 edges
9. `startFixtureServer()` - 19 edges
10. `CheckResult` - 19 edges

## Surprising Connections (you probably didn't know these)
- `newState()` --calls--> `createSessionState()`  [EXTRACTED]
  tests/integration/run-level-failures.test.ts → src/orchestrator/session.ts
- `runLikeCommand()` --calls--> `buildPageTasks()`  [EXTRACTED]
  tests/integration/run-level-failures.test.ts → src/cli/commands/run.ts
- `runLikeCommand()` --calls--> `runPagesParallel()`  [EXTRACTED]
  tests/integration/run-level-failures.test.ts → src/orchestrator/runner.ts
- `runLikeCommand()` --calls--> `addPageResult()`  [EXTRACTED]
  tests/integration/run-level-failures.test.ts → src/orchestrator/session.ts
- `runLikeCommand()` --calls--> `setSessionStatus()`  [EXTRACTED]
  tests/integration/run-level-failures.test.ts → src/orchestrator/session.ts

## Import Cycles
- None detected.

## Communities (31 total, 6 thin omitted)

### Community 0 - "dependencies"
Cohesion: 0.14
Nodes (14): dependencies, ajv@^8.17.1, commander@^12.1.0, dictionary-en@^4.0.0, dictionary-en-gb@^3.0.0, playwright@^1.49.1, smol-toml@^1.3.1, yaml@^2.6.1 (+6 more)

### Community 1 - "render-html.ts"
Cohesion: 0.16
Nodes (28): labels, Labels, t(), badge(), checklistHtml(), contentOf(), copyText(), designParity() (+20 more)

### Community 2 - "@eslint/js"
Cohesion: 0.40
Nodes (4): @eslint/js@^9.17.0, typescript-eslint@^8.18.1, @eslint/js, typescript-eslint

### Community 3 - "domain.ts"
Cohesion: 0.06
Nodes (63): playwright, annotationDetail(), captureFindingEvidence(), CaptureFindingOptions, captureInner(), hasVisual(), markMissingVisual(), safeName() (+55 more)

### Community 4 - "common.sh"
Cohesion: 0.12
Nodes (32): check-prerequisites.sh script, check_dir(), check_file(), find_specify_root(), format_speckit_command(), get_current_branch(), get_feature_paths(), get_invoke_separator() (+24 more)

### Community 5 - "steps"
Cohesion: 0.06
Nodes (30): args, inputs, integration, spec, default, prompt, type, any (+22 more)

### Community 6 - "run.ts"
Cohesion: 0.07
Nodes (58): launchBrowser(), newPage(), resolveLaunchOptions(), checkCommand(), designCheckCommand(), figmaExtractCommand(), reportCommand(), retestCommand() (+50 more)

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

### Community 13 - "domain.ts"
Cohesion: 0.05
Nodes (52): PageRunResult, classSignature(), colorPair(), compact(), FindingGroup, groupFindings(), humanize(), imageSrc() (+44 more)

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
Nodes (41): designImportCommand(), slugify(), DesignSectionSpec, chooseTexts(), containerElement(), DesignImportMapping, DesignImportResult, FigmaExport (+33 more)

### Community 19 - "figma-export.ts"
Cohesion: 0.08
Nodes (42): formatMap(), icon(), PagePreflight, preflightCommand(), PreflightReport, readThemeEnvironment(), ImportOptions, DesignTemplate (+34 more)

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
Cohesion: 0.07
Nodes (27): vitest, BrowserInput, BrowserLaunchRequest, BrowserSession, gotoPage(), LaunchOptions, PageHandle, pageHasPasswordGate() (+19 more)

### Community 27 - "spelling.d.ts"
Cohesion: 0.33
Nodes (3): dictionary-en, dictionary-en-gb, nspell

## Ambiguous Edges - Review These
- `featured-collection.liquid` → `snippets/product-card.liquid`  [AMBIGUOUS]
  tests/fixtures/theme/sections/featured-collection.liquid · relation: imports
- `theme.liquid` → `sections/footer.liquid`  [AMBIGUOUS]
  tests/fixtures/theme/layout/theme.liquid · relation: imports
- `theme.liquid` → `sections/header.liquid`  [AMBIGUOUS]
  tests/fixtures/theme/layout/theme.liquid · relation: imports

## Knowledge Gaps
- **7 isolated node(s):** `block.settings.product`, `section.settings.title`, `section.settings.heading`, `section.settings.text`, `snippets/product-card.liquid` (+2 more)
  These have ≤1 connection - possible missing edges. (Counts symbols only; 220 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **6 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `vitest` connect `vitest` to `domain.ts`, `run.ts`, `figma-adapter.ts`, `domain.ts`, `theme-dev.ts`, `devDependencies`, `package.json`, `figma-export.ts`, `figma-export.ts`?**
  _High betweenness centrality (0.119) - this node is a cross-community bridge._
- **What connects `block.settings.product`, `section.settings.title`, `section.settings.heading` to the rest of the system?**
  _7 weakly-connected nodes found - possible missing edges._
- **Should `dependencies` be split into smaller, more focused modules?**
  _Cohesion score 0.14285714285714285 - nodes in this community are weakly interconnected._
- **Why does `playwright` connect `domain.ts` to `package.json`, `dependencies`, `vitest`, `run.ts`?**
  _High betweenness centrality (0.031) - this node is a cross-community bridge._
- **Should `domain.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.05924510272336359 - nodes in this community are weakly interconnected._

### Low-confidence Hints
_AMBIGUOUS edges — the extractor was unsure. Verify before acting on these._

- **What is the exact relationship between `featured-collection.liquid` and `snippets/product-card.liquid`?**
  _Edge tagged AMBIGUOUS (relation: imports) - confidence is low._
- **What is the exact relationship between `theme.liquid` and `sections/footer.liquid`?**
  _Edge tagged AMBIGUOUS (relation: imports) - confidence is low._
# Graph Report - ui-ux-tester  (2026-12-11)

## Corpus Check
- 129 files · ~87,410 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 4 file(s) not represented in the graph (top: (none) 4)

## Summary
- 679 nodes · 1654 edges · 30 communities (28 shown, 2 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 9 edges (avg confidence: 0.68)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `677d9822`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- dependencies
- render-html.ts
- grouping.ts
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
- vitest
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
- playwright-manager.ts
- spelling.d.ts
- concurrency.ts
- SpellChecker

## God Nodes (most connected - your core abstractions)
1. `vitest` - 40 edges
2. `runCommand()` - 27 edges
3. `renderHtml()` - 25 edges
4. `playwright` - 23 edges
5. `Finding` - 22 edges
6. `makeEvidence()` - 22 edges
7. `runPageChecks()` - 21 edges
8. `Viewport` - 20 edges
9. `CheckResult` - 19 edges
10. `gotoPage()` - 17 edges

## Surprising Connections (you probably didn't know these)
- `DesignParitySection` --references--> `CheckResult`  [EXTRACTED]
  src/design/parity.ts → src/types/domain.ts
- `DesignParityOutput` --references--> `CheckResult`  [EXTRACTED]
  src/design/parity.ts → src/types/domain.ts
- `MatchResult` --references--> `Finding`  [EXTRACTED]
  src/report/retest-matching.ts → src/types/domain.ts
- `DesignSectionReport` --references--> `CheckResult`  [EXTRACTED]
  src/report/render-html.ts → src/types/domain.ts
- `CaptureFindingOptions` --references--> `Viewport`  [EXTRACTED]
  src/browser/evidence-capture.ts → src/types/domain.ts

## Import Cycles
- None detected.

## Communities (30 total, 2 thin omitted)

### Community 0 - "dependencies"
Cohesion: 0.12
Nodes (16): dependencies, @axe-core/playwright@^4.10.1, commander@^12.1.0, dictionary-en@^4.0.0, execa@^9.5.2, html-validate@^9.4.0, playwright@^1.49.1, smol-toml@^1.3.1 (+8 more)

### Community 1 - "render-html.ts"
Cohesion: 0.16
Nodes (28): labels, Labels, t(), badge(), checklistHtml(), contentOf(), copyText(), designParity() (+20 more)

### Community 2 - "grouping.ts"
Cohesion: 0.21
Nodes (16): classSignature(), colorPair(), compact(), FindingGroup, groupFindings(), humanize(), imageSrc(), isCollectionAria() (+8 more)

### Community 3 - "domain.ts"
Cohesion: 0.06
Nodes (66): playwright, captureScreenshot(), makeEvidence(), axeSeverity(), checkA11y(), checkKeyboardFocus(), FocusInfo, checkDomW3c() (+58 more)

### Community 4 - "common.sh"
Cohesion: 0.12
Nodes (32): check-prerequisites.sh script, check_dir(), check_file(), find_specify_root(), format_speckit_command(), get_current_branch(), get_feature_paths(), get_invoke_separator() (+24 more)

### Community 5 - "steps"
Cohesion: 0.06
Nodes (30): args, inputs, integration, spec, default, prompt, type, any (+22 more)

### Community 6 - "run.ts"
Cohesion: 0.10
Nodes (41): gotoPage(), launchBrowser(), newPage(), resolveLaunchOptions(), checkCommand(), designCheckCommand(), figmaExtractCommand(), reportCommand() (+33 more)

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

### Community 13 - "vitest"
Cohesion: 0.11
Nodes (14): vitest, resolveBrowserChannel(), jaccard(), matchFinding(), MatchResult, tokens(), invalidFindingMissingEvidence, stateWithFinding (+6 more)

### Community 14 - "theme-dev.ts"
Cohesion: 0.20
Nodes (14): formatThemeDevLinks(), available(), kindFromLine(), kindFromUrl(), LABEL_NEEDLES, LABELS, parseThemeDevLinks(), resolveThemeDevLink() (+6 more)

### Community 15 - "devDependencies"
Cohesion: 0.12
Nodes (16): devDependencies, eslint@^9.17.0, @eslint/js@^9.17.0, prettier@^3.4.2, tsx@^4.19.2, @types/node@^22.10.2, typescript@^5.7.2, typescript-eslint@^8.18.1 (+8 more)

### Community 16 - "package.json"
Cohesion: 0.15
Nodes (12): bin, uiux-test, dictionary-en-gb@^3.0.0, nspell@^2.1.5, description, engines, node, name (+4 more)

### Community 17 - "scripts"
Cohesion: 0.29
Nodes (7): scripts, build, dev, format, lint, test, test:watch

### Community 18 - "figma-export.ts"
Cohesion: 0.06
Nodes (56): designImportCommand(), slugify(), DesignElementSpec, DesignSectionSpec, chooseTexts(), containerElement(), DesignImportMapping, DesignImportResult (+48 more)

### Community 19 - "figma-export.ts"
Cohesion: 0.12
Nodes (28): formatMap(), icon(), PagePreflight, preflightCommand(), PreflightReport, readThemeEnvironment(), ImportOptions, DesignTemplate (+20 more)

### Community 20 - "parity.ts"
Cohesion: 0.13
Nodes (23): annotationDetail(), captureFindingEvidence(), CaptureFindingOptions, safeName(), clearMeasureOverlays(), drawGap(), drawSize(), installStyles() (+15 more)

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

### Community 26 - "playwright-manager.ts"
Cohesion: 0.11
Nodes (15): BrowserInput, BrowserLaunchRequest, BrowserSession, LaunchOptions, PageHandle, pageHasPasswordGate(), passStorefrontPassword(), stabilizePage() (+7 more)

### Community 27 - "spelling.d.ts"
Cohesion: 0.33
Nodes (3): dictionary-en, dictionary-en-gb, nspell

### Community 28 - "concurrency.ts"
Cohesion: 0.53
Nodes (4): CONCURRENCY_CAPS, DEFAULT_CONCURRENCY, mapWithConcurrency(), resolveConcurrency()

## Ambiguous Edges - Review These
- `featured-collection.liquid` → `snippets/product-card.liquid`  [AMBIGUOUS]
  tests/fixtures/theme/sections/featured-collection.liquid · relation: imports
- `theme.liquid` → `sections/footer.liquid`  [AMBIGUOUS]
  tests/fixtures/theme/layout/theme.liquid · relation: imports
- `theme.liquid` → `sections/header.liquid`  [AMBIGUOUS]
  tests/fixtures/theme/layout/theme.liquid · relation: imports

## Knowledge Gaps
- **7 isolated node(s):** `block.settings.product`, `section.settings.title`, `section.settings.heading`, `section.settings.text`, `snippets/product-card.liquid` (+2 more)
  These have ≤1 connection - possible missing edges. (Counts symbols only; 210 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **2 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `vitest` connect `vitest` to `grouping.ts`, `domain.ts`, `run.ts`, `figma-adapter.ts`, `theme-dev.ts`, `devDependencies`, `package.json`, `figma-export.ts`, `figma-export.ts`, `parity.ts`, `playwright-manager.ts`, `concurrency.ts`?**
  _High betweenness centrality (0.116) - this node is a cross-community bridge._
- **What connects `block.settings.product`, `section.settings.title`, `section.settings.heading` to the rest of the system?**
  _7 weakly-connected nodes found - possible missing edges._
- **Should `dependencies` be split into smaller, more focused modules?**
  _Cohesion score 0.125 - nodes in this community are weakly interconnected._
- **Why does `playwright` connect `domain.ts` to `dependencies`, `run.ts`, `package.json`, `parity.ts`, `playwright-manager.ts`?**
  _High betweenness centrality (0.027) - this node is a cross-community bridge._
- **Should `domain.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.05524634096062667 - nodes in this community are weakly interconnected._

### Low-confidence Hints
_AMBIGUOUS edges — the extractor was unsure. Verify before acting on these._

- **What is the exact relationship between `featured-collection.liquid` and `snippets/product-card.liquid`?**
  _Edge tagged AMBIGUOUS (relation: imports) - confidence is low._
- **What is the exact relationship between `theme.liquid` and `sections/footer.liquid`?**
  _Edge tagged AMBIGUOUS (relation: imports) - confidence is low._
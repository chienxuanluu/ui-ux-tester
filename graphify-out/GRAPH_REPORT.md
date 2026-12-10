# Graph Report - ui-ux-tester  (2026-12-10)

## Corpus Check
- 107 files · ~69,136 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 4 file(s) not represented in the graph (top: (none) 4)

## Summary
- 528 nodes · 1250 edges · 24 communities (23 shown, 1 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 7 edges (avg confidence: 0.64)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `2f380137`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- dependencies
- render-html.ts
- vitest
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
- playwright-manager.ts
- theme-dev.ts
- devDependencies
- package.json
- scripts
- preflight.ts
- vitest
- grouping.ts
- featured-collection.liquid
- settings_schema.json
- theme.liquid

## God Nodes (most connected - your core abstractions)
1. `vitest` - 31 edges
2. `runCommand()` - 25 edges
3. `renderHtml()` - 21 edges
4. `Finding` - 20 edges
5. `runPageChecks()` - 19 edges
6. `playwright` - 19 edges
7. `makeEvidence()` - 18 edges
8. `retestCommand()` - 17 edges
9. `Viewport` - 16 edges
10. `gotoPage()` - 15 edges

## Surprising Connections (you probably didn't know these)
- `CaptureFindingOptions` --references--> `Viewport`  [EXTRACTED]
  src/browser/evidence-capture.ts → src/types/domain.ts
- `runCommand()` --calls--> `captureFindingEvidence()`  [EXTRACTED]
  src/cli/commands/run.ts → src/browser/evidence-capture.ts
- `launchBrowser()` --calls--> `resolveProfile()`  [EXTRACTED]
  src/browser/playwright-manager.ts → src/browser/profile.ts
- `runPagesParallel()` --calls--> `newPage()`  [EXTRACTED]
  src/orchestrator/runner.ts → src/browser/playwright-manager.ts
- `gotoPage()` --calls--> `isStorefrontPasswordUrl()`  [EXTRACTED]
  src/browser/playwright-manager.ts → src/browser/theme-dev-url.ts

## Import Cycles
- None detected.

## Communities (24 total, 1 thin omitted)

### Community 0 - "dependencies"
Cohesion: 0.14
Nodes (14): dependencies, @axe-core/playwright@^4.10.1, commander@^12.1.0, html-validate@^9.4.0, playwright@^1.49.1, smol-toml@^1.3.1, yaml@^2.6.1, zod@^3.24.1 (+6 more)

### Community 1 - "render-html.ts"
Cohesion: 0.18
Nodes (24): labels, Labels, t(), badge(), checklistHtml(), contentOf(), copyText(), esc() (+16 more)

### Community 2 - "vitest"
Cohesion: 0.11
Nodes (18): PageRunResult, jaccard(), matchFinding(), MatchResult, tokens(), applySeverityOverride(), SEVERITY_RUBRIC, validateOverride() (+10 more)

### Community 3 - "domain.ts"
Cohesion: 0.08
Nodes (48): annotationDetail(), captureFindingEvidence(), CaptureFindingOptions, safeName(), captureScreenshot(), makeEvidence(), axeSeverity(), checkA11y() (+40 more)

### Community 4 - "common.sh"
Cohesion: 0.12
Nodes (32): check-prerequisites.sh script, check_dir(), check_file(), find_specify_root(), format_speckit_command(), get_current_branch(), get_feature_paths(), get_invoke_separator() (+24 more)

### Community 5 - "steps"
Cohesion: 0.06
Nodes (30): args, inputs, integration, spec, default, prompt, type, any (+22 more)

### Community 6 - "run.ts"
Cohesion: 0.09
Nodes (35): gotoPage(), launchBrowser(), newPage(), resolveLaunchOptions(), resolveBrowserChannel(), checkCommand(), reportCommand(), retestCommand() (+27 more)

### Community 7 - "figma-adapter.ts"
Cohesion: 0.19
Nodes (8): BrowserModule, BrowserPolicy, resolveBrowserPolicy(), fallbackDesignContext(), FigmaMcpClient, loadFigmaDesign(), lookupShopifyDev(), ShopifyDevMcpClient

### Community 8 - "rules"
Cohesion: 0.10
Nodes (19): scope, selector, rules, advisory, applicability, evidence_type, expected, group (+11 more)

### Community 9 - "schema.ts"
Cohesion: 0.17
Nodes (12): ajv@^8.17.1, ajv-formats@^3.0.1, ajv, ajv-formats, evidenceSchema, findingSchema, findingStatus, getContractValidator() (+4 more)

### Community 10 - "compilerOptions"
Cohesion: 0.12
Nodes (15): compilerOptions, declaration, esModuleInterop, forceConsistentCasingInFileNames, module, moduleResolution, outDir, resolveJsonModule (+7 more)

### Community 11 - "steps"
Cohesion: 0.13
Nodes (14): jobs, test, name, on, pull_request, push, branches, run (+6 more)

### Community 12 - "marketplace.json"
Cohesion: 0.29
Nodes (6): description, name, owner, name, plugins, $schema

### Community 13 - "playwright-manager.ts"
Cohesion: 0.11
Nodes (15): BrowserInput, BrowserLaunchRequest, BrowserSession, LaunchOptions, PageHandle, pageHasPasswordGate(), passStorefrontPassword(), stabilizePage() (+7 more)

### Community 14 - "theme-dev.ts"
Cohesion: 0.18
Nodes (16): execa@^9.5.2, execa, formatThemeDevLinks(), available(), kindFromLine(), kindFromUrl(), LABEL_NEEDLES, LABELS (+8 more)

### Community 15 - "devDependencies"
Cohesion: 0.14
Nodes (14): devDependencies, @eslint/js@^9.17.0, prettier@^3.4.2, tsx@^4.19.2, @types/node@^22.10.2, typescript@^5.7.2, typescript-eslint@^8.18.1, vitest@^2.1.8 (+6 more)

### Community 16 - "package.json"
Cohesion: 0.18
Nodes (10): bin, uiux-test, description, eslint@^9.17.0, engines, node, name, type (+2 more)

### Community 17 - "scripts"
Cohesion: 0.29
Nodes (7): scripts, build, dev, format, lint, test, test:watch

### Community 18 - "preflight.ts"
Cohesion: 0.12
Nodes (26): formatMap(), icon(), PagePreflight, preflightCommand(), PreflightReport, readThemeEnvironment(), checkPreflight(), DesignContextSummary (+18 more)

### Community 19 - "vitest"
Cohesion: 0.19
Nodes (13): playwright, vitest, getValidator(), loadCatalogue(), validateCatalogue(), SessionState, dirname, FixtureServer (+5 more)

### Community 20 - "grouping.ts"
Cohesion: 0.21
Nodes (16): classSignature(), colorPair(), compact(), FindingGroup, groupFindings(), humanize(), imageSrc(), isCollectionAria() (+8 more)

### Community 21 - "featured-collection.liquid"
Cohesion: 0.25
Nodes (5): block.settings.product, section.settings.title, section.settings.heading, section.settings.text, snippets/product-card.liquid

### Community 22 - "settings_schema.json"
Cohesion: 0.40
Nodes (4): settings.body_font, settings.body_size, settings.color_schemes, settings.heading_font

## Ambiguous Edges - Review These
- `theme.liquid` → `sections/footer.liquid`  [AMBIGUOUS]
  tests/fixtures/theme/layout/theme.liquid · relation: imports
- `theme.liquid` → `sections/header.liquid`  [AMBIGUOUS]
  tests/fixtures/theme/layout/theme.liquid · relation: imports
- `featured-collection.liquid` → `snippets/product-card.liquid`  [AMBIGUOUS]
  tests/fixtures/theme/sections/featured-collection.liquid · relation: imports

## Knowledge Gaps
- **7 isolated node(s):** `sections/header.liquid`, `sections/footer.liquid`, `snippets/product-card.liquid`, `section.settings.title`, `block.settings.product` (+2 more)
  These have ≤1 connection - possible missing edges. (Counts symbols only; 169 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **1 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `vitest` connect `vitest` to `vitest`, `domain.ts`, `run.ts`, `figma-adapter.ts`, `playwright-manager.ts`, `theme-dev.ts`, `devDependencies`, `package.json`, `preflight.ts`, `grouping.ts`?**
  _High betweenness centrality (0.104) - this node is a cross-community bridge._
- **What connects `sections/header.liquid`, `sections/footer.liquid`, `snippets/product-card.liquid` to the rest of the system?**
  _7 weakly-connected nodes found - possible missing edges._
- **Should `dependencies` be split into smaller, more focused modules?**
  _Cohesion score 0.14285714285714285 - nodes in this community are weakly interconnected._
- **Why does `playwright` connect `vitest` to `package.json`, `dependencies`, `domain.ts`, `playwright-manager.ts`?**
  _High betweenness centrality (0.028) - this node is a cross-community bridge._
- **Should `vitest` be split into smaller, more focused modules?**
  _Cohesion score 0.11083743842364532 - nodes in this community are weakly interconnected._

### Low-confidence Hints
_AMBIGUOUS edges — the extractor was unsure. Verify before acting on these._

- **What is the exact relationship between `theme.liquid` and `sections/footer.liquid`?**
  _Edge tagged AMBIGUOUS (relation: imports) - confidence is low._
- **What is the exact relationship between `theme.liquid` and `sections/header.liquid`?**
  _Edge tagged AMBIGUOUS (relation: imports) - confidence is low._
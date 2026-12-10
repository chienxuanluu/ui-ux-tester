# Graph Report - ui-ux-tester  (2026-12-10)

## Corpus Check
- 91 files · ~62,153 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 4 file(s) not represented in the graph (top: (none) 4)

## Summary
- 441 nodes · 1028 edges · 19 communities
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 7 edges (avg confidence: 0.64)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `c3f42a92`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- dependencies
- run.ts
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
- @eslint/js

## God Nodes (most connected - your core abstractions)
1. `vitest` - 25 edges
2. `runCommand()` - 24 edges
3. `runPageChecks()` - 19 edges
4. `retestCommand()` - 17 edges
5. `makeEvidence()` - 16 edges
6. `Finding` - 15 edges
7. `renderHtml()` - 15 edges
8. `playwright` - 15 edges
9. `Viewport` - 14 edges
10. `loadState()` - 14 edges

## Surprising Connections (you probably didn't know these)
- `runCommand()` --calls--> `formatThemeDevLinks()`  [EXTRACTED]
  src/cli/commands/run.ts → src/browser/theme-dev.ts
- `runCommand()` --calls--> `startThemeDev()`  [EXTRACTED]
  src/cli/commands/run.ts → src/browser/theme-dev.ts
- `runCommand()` --calls--> `makeEvidence()`  [EXTRACTED]
  src/cli/commands/run.ts → src/browser/evidence.ts
- `runCommand()` --calls--> `gotoPage()`  [EXTRACTED]
  src/cli/commands/run.ts → src/browser/playwright-manager.ts
- `runCommand()` --calls--> `launchBrowser()`  [EXTRACTED]
  src/cli/commands/run.ts → src/browser/playwright-manager.ts

## Import Cycles
- None detected.

## Communities (19 total, 0 thin omitted)

### Community 0 - "dependencies"
Cohesion: 0.14
Nodes (14): dependencies, ajv@^8.17.1, ajv-formats@^3.0.1, @axe-core/playwright@^4.10.1, commander@^12.1.0, html-validate@^9.4.0, playwright@^1.49.1, smol-toml@^1.3.1 (+6 more)

### Community 1 - "run.ts"
Cohesion: 0.12
Nodes (26): reportCommand(), joinUrl(), runCommand(), configSchema, DEFAULT_GROUPS, DEFAULT_VIEWPORTS, parseConfig(), resolveViewports() (+18 more)

### Community 2 - "vitest"
Cohesion: 0.13
Nodes (13): vitest, resolveBrowserChannel(), PageRunResult, jaccard(), matchFinding(), MatchResult, tokens(), Finding (+5 more)

### Community 3 - "domain.ts"
Cohesion: 0.08
Nodes (44): playwright, captureScreenshot(), makeEvidence(), checkA11y(), checkKeyboardFocus(), FocusInfo, checkDomW3c(), RunPageChecksOptions (+36 more)

### Community 4 - "common.sh"
Cohesion: 0.12
Nodes (32): check-prerequisites.sh script, check_dir(), check_file(), find_specify_root(), format_speckit_command(), get_current_branch(), get_feature_paths(), get_invoke_separator() (+24 more)

### Community 5 - "steps"
Cohesion: 0.06
Nodes (30): args, inputs, integration, spec, default, prompt, type, any (+22 more)

### Community 6 - "run.ts"
Cohesion: 0.09
Nodes (31): launchBrowser(), newPage(), resolveLaunchOptions(), defaultUserDataDir(), ResolvedProfile, resolveProfile(), runPageChecks(), checkCommand() (+23 more)

### Community 7 - "figma-adapter.ts"
Cohesion: 0.15
Nodes (11): BrowserModule, BrowserPolicy, resolveBrowserPolicy(), readThemeEnvironment(), DEFAULT_TOLERANCE, num(), fallbackDesignContext(), FigmaMcpClient (+3 more)

### Community 8 - "rules"
Cohesion: 0.10
Nodes (19): scope, selector, rules, advisory, applicability, evidence_type, expected, group (+11 more)

### Community 9 - "schema.ts"
Cohesion: 0.19
Nodes (11): zod@^3.24.1, zod, stateCommand(), evidenceSchema, findingSchema, findingStatus, getContractValidator(), historySchema (+3 more)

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
Cohesion: 0.13
Nodes (17): BrowserInput, BrowserLaunchRequest, BrowserSession, gotoPage(), LaunchOptions, PageHandle, passStorefrontPassword(), stabilizePage() (+9 more)

### Community 14 - "theme-dev.ts"
Cohesion: 0.18
Nodes (16): execa@^9.5.2, execa, formatThemeDevLinks(), available(), kindFromLine(), kindFromUrl(), LABEL_NEEDLES, LABELS (+8 more)

### Community 15 - "devDependencies"
Cohesion: 0.17
Nodes (12): devDependencies, eslint@^9.17.0, prettier@^3.4.2, tsx@^4.19.2, @types/node@^22.10.2, typescript@^5.7.2, vitest@^2.1.8, eslint (+4 more)

### Community 16 - "package.json"
Cohesion: 0.18
Nodes (10): bin, uiux-test, yaml@^2.6.1, description, engines, node, name, type (+2 more)

### Community 17 - "scripts"
Cohesion: 0.29
Nodes (7): scripts, build, dev, format, lint, test, test:watch

### Community 18 - "@eslint/js"
Cohesion: 0.40
Nodes (4): @eslint/js@^9.17.0, typescript-eslint@^8.18.1, @eslint/js, typescript-eslint

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `vitest` connect `vitest` to `run.ts`, `domain.ts`, `run.ts`, `figma-adapter.ts`, `playwright-manager.ts`, `theme-dev.ts`, `devDependencies`, `package.json`?**
  _High betweenness centrality (0.094) - this node is a cross-community bridge._
- **Should `dependencies` be split into smaller, more focused modules?**
  _Cohesion score 0.14285714285714285 - nodes in this community are weakly interconnected._
- **Why does `playwright` connect `domain.ts` to `package.json`, `dependencies`, `playwright-manager.ts`, `run.ts`?**
  _High betweenness centrality (0.035) - this node is a cross-community bridge._
- **Should `run.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.12380952380952381 - nodes in this community are weakly interconnected._
- **Why does `scripts` connect `scripts` to `package.json`?**
  _High betweenness centrality (0.019) - this node is a cross-community bridge._
- **Should `vitest` be split into smaller, more focused modules?**
  _Cohesion score 0.13333333333333333 - nodes in this community are weakly interconnected._
- **Should `domain.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.07909604519774012 - nodes in this community are weakly interconnected._
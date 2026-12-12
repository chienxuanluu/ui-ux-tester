# Quickstart: Actions Check Group

Runnable checks that prove feature 004 works end to end. Run from the repo root.

## 1. Unit — plan parsing and page matching

```sh
npm test -- tests/unit/action-plan.test.ts
```

Expected: valid plans accepted; duplicate ids, unknown keys, `select` without `option`,
`focusReturn` without `close`, invalid regex and unknown pages rejected with a message
naming the entry.

## 2. Integration — fixture scenarios

```sh
npm test -- tests/integration/actions.test.ts tests/integration/actions-restoration.test.ts tests/integration/actions-retest.test.ts
```

Expected:

- `/actions`: quickview, variant select (label and value), add-to-cart drawer and menu all
  pass; one result per action and rule; before/after screenshots exist on disk.
- `/actions-broken`: one finding each for trigger-missing, no-effect, close-failed,
  focus-return; page status stays `completed`.
- Restoration: a marker check after a failing close still sees the clean page.
- Retest: action finding without a plan exits non-zero and leaves the status unchanged;
  with the recorded plan the action is re-exercised.

## 3. CLI on the local fixture (manual)

Start a fixture server on a known port (or use the test harness), then:

```sh
cat > /tmp/actions.json <<'EOF'
{
  "version": 1,
  "actions": [
    {
      "id": "quickview",
      "page": "/actions",
      "trigger": "[data-quickview]",
      "expect": { "visible": "#quickview-modal" },
      "close": { "key": "Escape" },
      "focusReturn": true
    }
  ]
}
EOF

npx tsx src/cli/index.ts run \
  --preview-url http://127.0.0.1:4173 \
  --pages /actions \
  --groups actions \
  --actions /tmp/actions.json \
  --no-design \
  --output-dir /tmp/uiux-actions \
  --session-id actions-demo
```

Expected: exit 0; `output_uiux/sessions/actions-demo/report.md` lists the action check;
`evidence/` contains `actions-demo`-prefixed `-before.jpg` / `-after.jpg` files; state.json
contains `session.actionPlan.path`.

## 4. Retest refusal (false-green guard)

```sh
mv /tmp/actions.json /tmp/actions.json.bak
npx tsx src/cli/index.ts retest --session actions-demo --findings <actions-finding-id> --output-dir /tmp/uiux-actions
```

Expected: non-zero exit with a message about the missing action plan; the finding's status
and history are unchanged. Restore the plan and rerun to see a real verdict.

## 5. Contract validity

The integration tests load the produced session and assert `validateState` and
`validateStateContract` pass, including `session.actionPlan` and the widened
`phaseCoverage.phase1` enum.

## Exit criteria before a real-store replay

1. Sections 1–2 green; full suite (`npm test`) green with no coverage regression.
2. One real preview (Monarc PDP) run with a quickview + variant plan:
   - all declared actions either pass or produce an actionable finding;
   - report screenshots show the clean page after the run (no leftover drawer);
   - retest of an action finding works with the recorded plan and refuses without it.
3. Documented limitation checked: add-to-cart adds an item to the preview store's cart.
# FlowForge Expressions, DAGs & Simulation

FlowForge provides safe static analysis, dry-run simulation, and expression evaluation for automation workflows.

## Safe Expression Engine (`src/lib/engine/advanced/expr.ts`)

Expressions are parsed by a recursive-descent parser and evaluated against `{ payload, vars, steps }` with a strict 64-level depth limit and **no `eval()` or `Function()`**.

- **Operators:** `+`, `-`, `*`, `/`, `%`, `==`, `!=`, `<`, `<=`, `>`, `>=`, `&&`, `||`, `!`, and ternary `cond ? a : b`
- **Built-in Functions:** `len`, `lower`, `upper`, `trim`, `contains`, `split`, `join`, `round`, `floor`, `ceil`, `abs`, `min`, `max`, `coalesce`, `if`, `regexMatch`, `toNumber`, `toString`

Example:
```text
payload.amount >= 200 && contains(lower(trim(payload.customer.email)), "@acme.com")
```

## DAG Dependency Analysis & Dry-Run Simulation

- **DAG Analyzer (`src/lib/engine/advanced/dag.ts`):** Tracks `{{steps.<saveAs>}}` dependencies across steps, detects missing upstream producers, and groups independent steps into parallel execution waves.
- **Simulator (`/workflows/simulator`):** Runs any workflow with a custom mock trigger payload and mock HTTP outputs without sending real emails or external requests.
- **Linter (`src/lib/engine/advanced/step-linter.ts`):** Flags hardcoded secrets, non-HTTPS endpoints, invalid cron strings, and long cumulative delays.
- **Cron Inspector (`/admin/diagnostics`):** Full 5-field POSIX cron parser supporting `MON-FRI`, `JAN-DEC`, ranges, steps, and lists, with human-readable explanations and next-N UTC timestamps.

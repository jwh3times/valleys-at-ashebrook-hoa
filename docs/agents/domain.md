# Domain Docs

How the engineering skills should consume this repo's domain documentation when exploring the
codebase.

## Before exploring, read these

- **`CONTEXT.md`** at the repo root, or
- **`CONTEXT-MAP.md`** at the repo root if it exists — it points at one `CONTEXT.md` per context.
  Read each one relevant to the topic.
- **`docs/adr/`** — read ADRs that touch the area you're about to work in. In multi-context repos,
  also check `src/<context>/docs/adr/` for context-scoped decisions.

This repo's `docs/adr/` is already populated, so that step has real material: start at
[`docs/adr/README.md`](../adr/README.md), which indexes every ADR with a one-line title, and read the
ones covering your area rather than the whole directory.

If any of these files don't exist, **proceed silently**. Don't flag their absence; don't suggest
creating them upfront. The `/domain-modeling` skill (reached via `/grill-with-docs` and
`/improve-codebase-architecture`) creates them lazily when terms or decisions actually get resolved.

## File structure

This repo is **single-context** — one `CONTEXT.md` at the root plus `docs/adr/`:

```
/
├── CONTEXT.md
├── docs/adr/
│   ├── 0001-event-sourced-orders.md
│   └── 0002-postgres-for-write-model.md
└── src/
```

Multi-context repo (presence of `CONTEXT-MAP.md` at the root):

```
/
├── CONTEXT-MAP.md
├── docs/adr/                          ← system-wide decisions
└── src/
    ├── ordering/
    │   ├── CONTEXT.md
    │   └── docs/adr/                  ← context-specific decisions
    └── billing/
        ├── CONTEXT.md
        └── docs/adr/
```

## Use the glossary's vocabulary

When your output names a domain concept (in an issue title, a refactor proposal, a hypothesis, a
test name), use the term as defined in `CONTEXT.md`. Don't drift to synonyms the glossary explicitly
avoids.

If the concept you need isn't in the glossary yet, that's a signal — either you're inventing language
the project doesn't use (reconsider) or there's a real gap (note it for `/domain-modeling`).

## Flag ADR conflicts

If your output contradicts an existing ADR, surface it explicitly rather than silently overriding:

> _Contradicts ADR-0007 (event-sourced orders) — but worth reopening because…_

## Keep superseded ADRs

This repository overrides the deletion guidance in `/domain-modeling`'s `ADR-FORMAT.md`.
Write a new ADR for the replacement decision. Never delete the superseded ADR. Add a
`**Status:** Superseded by` line linking to its replacement, as in
[ADR 0011](../adr/0011-claude-sourced-agent-assets-mirrored-for-codex.md). Keep both entries in
the [ADR index](../adr/README.md) and name the replacement beside the old entry. For a partial
change, say which part was superseded in both the status line and the index.

## The association is self-managed

The document corpus holds a large body of material from a former management company, including an
owner portal that took payments. That arrangement is not current: the association manages itself
(ADR 0025). Before treating any corpus document as current practice, check its date and whether it
predates the change, and keep any manager's name out of public issues and commits; refer to the
role.

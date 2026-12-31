# Project files

Two files live in the project, both committed.

## `.loading-states/config.json`

```json
{
  "sources": [
    { "path": "apps/web/src", "stack": "react" },
    { "path": "apps/cli/src", "stack": "rust" }
  ],
  "sharedParts": ["packages/ui/src", "apps/cli/src/progress.rs"],
  "use": {
    "control": "PendingButton from @acme/ui",
    "content": "SkeletonRows, SkeletonCards, SkeletonPanel or SkeletonText from @acme/ui",
    "terminal": "ProgressLine in apps/cli/src/progress.rs"
  },
  "rules": [
    { "path": "apps/web/DESIGN.md", "heading": "## Loading" }
  ]
}
```

| Field | Meaning |
| --- | --- |
| `sources` | Folders to check, each with its stack: `react` or `rust` |
| `sharedParts` | Files or folders where the parts live. Nothing in them is counted |
| `use` | What to use instead, named in a failure and in the rules block |
| `rules` | Documents that receive the rules block. `heading` is written inside the block |

Test files are never counted (`*.test.*`, `*.spec.*`, `__tests__`, `tests/`).

## `.loading-states/baseline.json`

Written by `audit`: the count per class and per file. `check` fails when any
file has more of a class than its line here. After moving or renaming a file,
run `audit`; it accepts the move because the total did not rise.

| Class | What is counted |
| --- | --- |
| `content` | A spinner standing in a page, list, panel or dialog |
| `control` | A spinner inside a button, link or menu item, or a label swapped for "Saving..." |
| `terminal` | A progress line or spinner drawn outside the shared part |

## In the project's check

```make
check-loading:
	node .claude/skills/loading-states/scripts/loading-states.mjs check
```

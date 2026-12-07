# Writing the chain to a tracker

One task per pull request, under the epic, in build order. Put the merge
condition ("merges on its own; nothing reaches it until the last task") where
the tracker keeps acceptance criteria.

## Beads

Detect: a `.beads/` directory, `bd` on the path.

```sh
bd create --title="Signup: extract the field component" --type=task --parent=<epic> \
  --description="What lands and why" \
  --acceptance="Merges on its own; nothing renders the new component yet"
bd dep add <later-task> <earlier-task>
bd ready
```

`bd dep add A B` means A waits on B. `bd ready` then hands the tasks out in
order.

## Linear

Detect: a Linear connector or CLI, issue keys such as `ENG-142` in branch
names or commits.

- One sub-issue per task under the epic's issue.
- A "blocked by" relation from each task to the one before it.
- The merge condition and the proving check in the description.

## GitHub issues

Detect: `gh` on the path, issues enabled, no other tracker.

```sh
gh issue create --title "Signup: extract the field component" \
  --body "Part of #<epic>. Blocked by #<earlier>. Merges on its own; nothing renders the new component yet."
```

Keep a task list in the epic's issue in build order, one line per task.

## Another tracker

Use its own parent and blocking relations. If it has neither, number the
titles (`1/6`, `2/6`) and name the task each one waits on in its body.

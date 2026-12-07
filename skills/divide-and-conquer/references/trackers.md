# Writing the chain to a tracker

One task per pull request, in build order. Put the merge condition ("merges
on its own; nothing reaches it until the last task") and the proving check
where the tracker keeps acceptance criteria.

## Which tracker is in use

A tracker counts when the repository uses it, never because its tool or
connector is present in the session:

- **Beads**: the repository has a `.beads/` directory.
- **Linear**: issue keys such as `ENG-142` appear in recent branch names or
  commits, or the repository's instructions for agents name Linear.
- **GitHub issues**: `gh issue list --state all --limit 1` returns an issue,
  or the repository's instructions for agents name GitHub issues.

When two are in use, ask which. When none is, give the chain in the reply.

## The parent

Put the tasks under the epic the plan belongs to. When the tracker has no
epic for it, create one as the first item of the chain, shown in the table
and agreed with the rest.

## Beads

```sh
first=$(bd create --silent --title="Signup: extract the field component" --type=task \
  --parent=<epic> --description="What lands and why" \
  --acceptance="Merges on its own; nothing renders the new component yet")
bd create --silent --title="Signup: the form, unreachable" --type=task \
  --parent=<epic> --deps "blocked-by:$first" --description="…" --acceptance="…"
bd ready --parent <epic>
```

`--silent` prints only the new id. `bd ready --parent <epic>` lists every
task of the chain that waits on nothing, so the next one to work is always
there. To add an order afterwards, `bd dep add <later> <earlier>` makes the
first wait on the second.

## Linear

- One sub-issue per task under the epic's issue.
- A "blocked by" relation from each task to the one before it.
- The merge condition and the proving check in the description.

## GitHub issues

```sh
gh issue create --title "Signup: the form, unreachable" \
  --parent <epic> --blocked-by <earlier> \
  --body "Merges on its own; no route opens the form until the last task. Proved by the form's tests."
```

`--parent` makes a sub-issue and `--blocked-by` a blocking relation. On a
`gh` without those flags, write "Part of #<epic>. Blocked by #<earlier>." in
the body and keep a task list in the epic's issue in build order.

## Another tracker

Use its own parent and blocking relations. If it has neither, number the
titles (`1/6`, `2/6`) and name the task each one waits on in its body.

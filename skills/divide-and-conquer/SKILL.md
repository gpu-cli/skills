---
name: divide-and-conquer
description: "Cuts a plan or epic into small tasks that each merge as one pull request. Use for split PR, break down work."
---

# Divide and Conquer

Each leaf task lands as one pull request, merged on its own, in order. A pull
request does not have to finish the feature; it has to leave the main branch
working. Merged is not released and not visible: unfinished work stays
unreachable until the last piece turns it on.

Work held in one branch until the whole plan is done conflicts with everything
merged meanwhile, and its finished parts wait on its slowest.

## 1. Read the preferences

Everything below is a default. Read what overrides it, most specific first,
and follow it:

1. What the person said in this conversation.
2. The repository's instructions for agents (`AGENTS.md`, `CLAUDE.md`, a
   contributing guide).
3. `.divide-and-conquer.md` at the repository root, then
   `~/.divide-and-conquer.md`: free text such as "the size guide is 150 lines
   here", "no feature flags", "one pull request per epic in this repository".

When the person states a lasting preference, offer to write it to one of the
two files. Never write it unasked.

## 2. Slice in this order

Leave out a step the plan does not need.

1. **Preparation**: a rename, a move or an extracted piece, with no change in
   behaviour. Trivial to review, and it shrinks every later diff.
2. **The contract**: a schema, migration, endpoint or type, landed before
   anything calls it.
3. **The behaviour**, one state or path per task (empty, loading, the main
   path, each error), unreachable or behind a flag.
4. **The entry point**: the small change that makes it reachable. Whatever a
   person must try by hand waits on this task alone.

A list of fixes is one task per fix, never one task for the list.

## 3. Check each task before creating it

- Its title names one change. A title that needs "and" is two tasks.
- It can merge the day it opens. As a guide, under about 400 changed lines,
  generated files and lockfiles left out.
- It says how the main branch works with the rest unbuilt ("no route opens
  this screen until the last task").
- It names the check that proves it: a test, a command, a screenshot.
- It names what it waits on.

Split a task that fails a check now, never after its code is written. When a
piece cannot be split (a generated file, a migration that must be whole), say
why in the task.

## 4. Show the chain, then write it

Show the chain as a table before creating anything: order, title, what lands,
how it stays hidden, estimated size, waits on. Create the tasks once the
person agrees, or at once when they asked for the tasks outright.

Write to the tracker the repository already uses; detect it, and ask only
when two are in use. `references/trackers.md` holds the commands for Beads,
Linear and GitHub issues. With no tracker, give the chain in the reply and
stop: do not invent a file.

## 5. Work the chain

- One task, one branch, one pull request. Start the next from the merged main
  branch, or build on the open branch while it waits for review.
- A pull request that grows past its task is split again: move the extra into
  a new task behind it.
- For a large branch that already exists, slice it the same way: land its
  preparation and its contract as their own pull requests first, then rebase
  what remains onto them.

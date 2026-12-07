---
name: divide-and-conquer
description: "Cuts a plan or epic into small tasks that each merge as one pull request. Use for split PR, break down work, slice."
---

# Divide and Conquer

Each leaf task lands as one pull request, merged on its own, in order. A pull
request does not have to finish the feature; it has to leave the main branch
working. Merged is not released and not visible: unfinished work stays
unreachable until the last piece turns it on.

Work held in one branch until the whole plan is done conflicts with everything
merged meanwhile, and its finished parts wait on its slowest.

## 1. Read the preferences

Everything below is a default. Read these, and where two disagree the earlier
one wins:

1. What the person said in this conversation.
2. `.divide-and-conquer.md` at the repository root: the repository's rules for
   this skill.
3. `~/.divide-and-conquer.md`: the person's own habits.
4. The repository's general instructions for agents (`AGENTS.md`, `CLAUDE.md`,
   a contributing guide).

Each file is free text, such as "the size guide is 150 lines here", "no
feature flags" or "one pull request per epic in this repository".

When the person states a lasting preference, offer to record it: a rule for
everyone in the repository goes in the repository's file, as a change they
commit; a personal habit goes in the home file. Never write either unasked.

## 2. Slice in this order

Leave out a step the plan does not need.

1. **Preparation**: an internal rename, a move or an extracted piece, with no
   change in behaviour.
2. **The contract, when it only adds**: a new table, column, endpoint, field
   or type, landed before anything calls it.
3. **The behaviour**, one state or path per task (empty, loading, the main
   path, each error), unreachable or behind a flag.
4. **The entry point**: the small change that makes it reachable. Whatever a
   person must try by hand waits on this task alone.
5. **Removal**: a dropped column, a removed field, a renamed endpoint or a
   narrowed type lands last, once nothing reads the old shape, deployed
   clients included. A rename across a public or stored boundary is an
   addition, a move and a removal, never preparation.

A list of fixes is one task per fix; trivial fixes that pass the checks below
as one change may share a task.

## 3. Check each task before creating it

- Its title names one change. A title that needs "and" is two tasks.
- It can merge the day it opens. As a guide, under about 400 lines added plus
  deleted, tests included, generated files and lockfiles left out.
- It says how the main branch works with the rest unbuilt ("no route opens
  this screen until the last task").
- It names the check that proves it: a test, a command, or a screenshot taken
  through a story, a fixture or a local flag while the work is unreachable.
- It names what it waits on.

Split a task that fails a check now, never after its code is written. When a
piece cannot be split (a generated file, a migration that must be whole), say
why in the task.

## 4. Show the chain, then write it

Show the chain as a table before creating anything: order, title, what lands,
how it stays hidden, estimated size, waits on. Create the tasks once the
person agrees. Skip the wait only on an explicit request to create them in
the tracker. With no person to agree, show the chain and stop.

Write to the tracker the repository already uses. `references/trackers.md`
says how to tell which one that is, and holds the commands for Beads, Linear
and GitHub issues. A tool that is merely installed is not a tracker in use:
with none in use, give the chain in the reply and stop, and do not invent a
file.

## 5. Work the chain

- One task, one branch, one pull request. Start the next from the merged main
  branch.
- To build on a pull request still in review, stack on it:
  `references/branches.md`.
- A pull request that grows past its task is split again: move the extra into
  a new task behind it.
- A large branch that already exists is sliced the same way, by copying
  pieces out to new branches. Never rewrite or force-push a branch without
  the person's consent, and never one that someone else works on:
  `references/branches.md`.

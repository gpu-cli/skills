# Branches for a chain

## Stacking on a pull request in review

- Branch the next task from the open task's branch, and open its pull request
  against that branch, so its diff shows only its own change.
- When the parent merges, point the child's pull request at the main branch.
- Bring the child up to date by merging the main branch into it. After a
  squash merge of the parent, a plain rebase replays the parent's commits and
  conflicts; use `git rebase --onto origin/main <parent's last commit>`
  instead, and only on a branch that is yours alone.
- Keep a stack to two or three deep. A deeper one is a sign the first is not
  merging the day it opens.

## Slicing a large branch that already exists

Copy pieces out; leave the large branch as it is until the pieces have merged.

1. Slice it on paper first, as for a new plan: preparation, additions to the
   contract, behaviour, entry point, removals.
2. For each piece, in order, make a new branch from the main branch and bring
   the piece over: `git checkout <large-branch> -- <paths>` for whole files,
   `git cherry-pick <commit>` for a commit that holds only that piece.
3. Open a pull request for the piece and land it.
4. Once pieces have merged, bring the large branch up to date by merging the
   main branch into it. What is left in its diff is what is still to slice.

Rebasing the large branch instead rewrites it, and pushing that needs a
force-push. Do either only when the person asks for it, and never on a branch
someone else works on.

---
name: loading-states
description: "Makes every wait say what it is doing: skeletons, spinners, progress, time left. Use for any loading state."
---

# Loading states

One system for waiting, the same in every project: rules an agent reads, a
check that stops bare spinners coming back, one progress shape, and recipes per
stack. A project receives generated copies and never edits them by hand.

```text
/loading-states audit | adopt | check | update
```

| Argument | Do |
| --- | --- |
| `audit` | Count what the project has today and write the baseline |
| `adopt` | Write the rules into the project's own documents |
| `check` | Fail if a count rose or a rules block was edited |
| `update` | After installing a newer kit, regenerate the blocks |
| *(none)* | Improve the loading state in front of you, using the rules and the recipe for its stack |

All four commands are one script with no dependencies (Node 20 or newer), run
from the project root. `<skill>` is the directory this file is in:

```bash
node <skill>/scripts/loading-states.mjs <command>
```

## Setting up a project

1. Write `.loading-states/config.json`. Ask only for what the code cannot tell
   you. [references/config.md](references/config.md) has every field.
2. `audit`. Read the list it prints: each line is a wait that says nothing.
3. `adopt`. It writes a marked block into each document named in the config,
   and leaves every word outside the markers alone.
4. Add `check` to the command the project already runs before a merge.
5. Build the shared parts from the recipe for the stack, then move the listed
   waits onto them. Run `audit` again after each batch to lower the baseline.

Commit `config.json` and `baseline.json` together with the change that moved
them. The baseline only goes down: `audit` refuses to raise it unless told
`--allow-rise`, and that needs a reason in the pull request.

## The rules

[references/rules.md](references/rules.md) is the only source. Read it before
writing any loading state. Projects see the same text through `adopt`; never
paste a second copy into a document, a prompt or a comment.

## Choosing the part

1. **Will content appear here?** Draw a skeleton in its shape and at its size.
2. **Did a person press something?** The control names the work, keeps its
   width and refuses a second press.
3. **Is the work counted?** Show done, total and phase, and time left once
   there is something to base it on.
4. **Is it none of these?** Say what is happening in a sentence, and what to do
   if it fails.

## Recipes

- React and Next.js: [references/react.md](references/react.md)
- A Rust command line: [references/rust.md](references/rust.md)
- The progress shape every surface shares:
  [references/progress.md](references/progress.md)

A stack without a recipe follows the rules and the progress shape. Add its
recipe and check patterns here, not in the project.

## Changing the kit

A lesson learned in one project belongs here. Change the source, raise `VERSION`,
add a line to `CHANGELOG.md`, run `bash tests/selftest.sh`, then in each project
install the new kit and run `update`.

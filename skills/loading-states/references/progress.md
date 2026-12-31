# The progress shape

One shape for every counted or named wait, whether a page draws it, a terminal
prints it or an agent reads it. The schema is
[../schema/progress.schema.json](../schema/progress.schema.json) and
[../schema/samples.json](../schema/samples.json) has valid and invalid events.

```json
{"type":"progress","state":"running","phase":"Checking your dependencies","units_done":2,"units_total":5,"unit":"checks","elapsed_seconds":41,"typical_seconds":160,"seconds_left":119}
```

| Field | Meaning |
| --- | --- |
| `state` | `running`, `stalled`, `done` or `failed` |
| `phase` | What is happening, in plain words |
| `units_done`, `units_total`, `unit` | Counted work. Leave all out when it isn't counted |
| `rate` | Units finished per second, once some have |
| `typical_seconds` | How long this work usually takes, from finished runs of the same kind |
| `seconds_left` | Only with a `rate` or `typical_seconds`, and absent once the usual time has passed |
| `elapsed_seconds` | Since the work began |

Rules for a reader and a writer:

- One event per change, one JSON object per line. Not one per tick.
- A reader ignores fields it doesn't know, so fields can be added.
- `phase` never holds a secret, code, a file's contents or an internal name.
- Averages never mix kinds of work: a quick run says nothing about a deep one.

## Showing time left

| Known | Show |
| --- | --- |
| Nothing | Time passed, or nothing |
| More than two minutes left | "about 4 min left", rounded up to the minute |
| One to two minutes | "about 2 min left" |
| Under a minute | "under a minute left" |
| The usual time has passed | "taking longer than usual" |

The number shown never goes up during one wait. If a new estimate is higher,
keep the old one until time catches up with it.

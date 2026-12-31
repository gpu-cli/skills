# React and Next.js

Build these once in the project's component library, then use them everywhere.
Names are suggestions; put the ones the project uses in `config.use`.

## Parts

| Part | Does |
| --- | --- |
| `PendingButton` | A button that names its work while it waits |
| `PendingLabel` | The same inside, for a menu item or a library's own button |
| `Skeleton` | Wraps shapes, says "Loading issues" once, waits before it appears |
| `SkeletonRows`, `SkeletonCards`, `SkeletonPanel`, `SkeletonText` | Shapes with a count and a height |
| `ProgressLine` | Phase, done of total, time left, and a bar only when counted |

**A pressed control.** Put both labels in one grid cell and hide one with
`visibility`, so the button is always as wide as the longer label. Use
`aria-disabled` and swallow the press; `disabled` drops keyboard focus. Stop the
event as well, or Enter submits the form again.

```tsx
<span className="inline-grid">
  <span className={`col-start-1 row-start-1 ${pending ? "invisible" : ""}`}>Connect GitHub</span>
  <span className={`col-start-1 row-start-1 ${pending ? "" : "invisible"}`}>Connecting GitHub</span>
</span>
```

**Waiting before drawing.** Do it in CSS, so that it also works before any
script has loaded: fade in over 200 ms after a delay of 150 ms with
`animation-fill-mode: both`.

**Shapes need content.** An empty outlined box reads as an empty panel. Draw a
heading bar and a text bar inside it.

**Reading aloud.** `role="status"` goes on the phase only. Shapes are
`aria-hidden`; counts are not announced.

## Holding a page's shape

Give every route a `loading.tsx`. The number of rows comes from, in order:

1. A count already held, such as the badge on the tab. Pass it down in a
   context from the layout.
2. The sizes from last time. Measure the page after it settles
   (`ResizeObserver`), store block heights and the row count per kind of page,
   never per item. Store numbers only and check them when reading.
3. A typical shape in code, with as many rows as the screen fits.

- Read storage with `useSyncExternalStore` and a server snapshot of the typical
  shape. Reading it in an effect draws twice; reading it in render breaks
  hydration.
- Don't store while a list is filtered: that isn't what the page opens with.
- Store per screen width class. A phone's heights are wrong on a desktop.
- "Load more" draws exactly the rows still to come, inside the same panel.

## Starting early

Prefetch a link once a mouse has rested on it for about 80 ms, on focus and on
touch; cancel when it leaves or scrolls. In long lists turn off the prefetch
that happens when a link scrolls into view. In Next.js:

```tsx
router.prefetch(href, { kind: "full" }); // the page, not only its placeholder
```

Set `experimental.staleTimes` so the result is still there at the press. Next.js
does not prefetch in development: check this on a production build.

A title can move from the row to the page with React's `<ViewTransition>`
sharing one `name`. Keep it under 250 ms and turn it off for reduced motion. It
doesn't run when the browser's own back button is pressed.

## Work on a server

- Show the phase, done of total, and time left from the usual duration. Never
  work out time left from the share done: steps differ too much.
- Keep the first usual duration received, or the time left can go up.
- Name the state when nothing has moved for longer than the slowest step takes.
- Put "2 of 6" in the tab's title while it runs and restore it after.

## Testing

Check that a pending button ignores a second press and Enter, that a skeleton
draws the count it is given, that a stored shape holds nothing but numbers, and
that nothing moves when content arrives.

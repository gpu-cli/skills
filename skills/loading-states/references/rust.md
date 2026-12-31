# A Rust command line

One module, say `src/progress.rs`, with no new dependency.

```rust
let progress = ProgressLine::for_terminal();
for (done, file) in files.iter().enumerate() {
    progress.step(Step::counted(format!("Checking {file}"), done, files.len(), "files"));
    check(file)?;          // an early return clears the line too
}
progress.finish();         // cleared before the result is printed
println!("{report}");
```

## What it does

- Draws on stderr, and only if `std::io::stderr().is_terminal()` and `TERM`
  isn't `dumb`. Otherwise it does nothing: no thread, no bytes.
- Waits 400 ms before the first draw, then redraws once a second and on each
  change of step.
- Clears itself with `\r\x1b[2K` on finish, on drop and on Ctrl-C.
- Colours only without `NO_COLOR`.
- With the command's JSON format, writes one [progress event](progress.md) per
  change to stderr instead, and never draws.

## Traps

- **Blocking work.** Redraw from a thread of its own. A task on a
  single-threaded runtime never runs while a blocking read waits.
- **Long lines.** One that wraps can't be cleared. Turn wrapping off around the
  text: `\x1b[?7l` … `\x1b[?7h`.
- **Names from outside.** A file name or a server's message can hold escape
  codes. Remove control characters before drawing.
- **Ctrl-C.** Taking over the signal means exiting yourself: clear, then exit
  with 130. Say in the help whether the work itself stops.
- **Timeouts.** A blocking socket's timeout reads "resource temporarily
  unavailable". Say what was waited for, how long, and what to try.
- **Following work elsewhere.** Ask again as often as the server says. Retry a
  dropped connection a few times, then stop and say the work carries on.
  Exit with the code the command gives without following.
- **Progress on the terminal's tab** (`OSC 9;4`). Some terminals show it as a
  notification. Send it only to those known to support it, never inside tmux or
  screen, and always clear it.

## Testing

Split the drawing from the clock: a renderer that writes into any `Write` and is
told the time. Then check, without sleeping:

- a fast answer writes nothing
- a slow one is cleared before the result
- a pipe gets nothing
- JSON gets one event per change and none per tick
- a name with an escape code can't steer the terminal

Run the binary once against a stand-in server to check stdout, stderr and the
exit code, and once in a real terminal to see it.

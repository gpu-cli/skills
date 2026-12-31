#!/usr/bin/env bash
# loading-states self-test: runs the script against a throwaway project.
#
# Usage: bash selftest.sh   (exits non-zero if any assertion fails)
set -u

KIT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
pass=0; fail=0
ok()  { pass=$((pass+1)); printf '  ok   %s\n' "$1"; }
bad() { fail=$((fail+1)); printf '  FAIL %s\n%s\n' "$1" "${out:-}"; }

# Install a copy, as a project has, so a newer version can be simulated.
cp -R "$KIT" "$TMP/kit"
run() { out="$(node "$TMP/kit/scripts/loading-states.mjs" "$@" 2>&1)"; code=$?; }
passes()  { local label="$1"; shift; run "$@"; [ "$code" -eq 0 ] && ok "$label" || bad "$label"; }
refuses() { local label="$1"; shift; run "$@"; [ "$code" -ne 0 ] && ok "$label" || bad "$label"; }
says()    { case "$out" in *"$2"*) ok "$1" ;; *) bad "$1 (no '$2')" ;; esac; }

mkdir -p "$TMP/app/web/__tests__" "$TMP/app/ui" "$TMP/app/cli" "$TMP/app/.loading-states"
cd "$TMP/app" || exit 1

refuses "an audit without a config stops" audit
says "and points at the config fields" "references/config.md"

cat > .loading-states/config.json <<'JSON'
{
  "sources": [{ "path": "web", "stack": "react" }, { "path": "ui", "stack": "react" }, { "path": "cli", "stack": "rust" }],
  "sharedParts": ["ui", "cli/progress.rs"],
  "use": { "control": "PendingButton from ui", "content": "SkeletonRows from ui" },
  "rules": [{ "path": "DESIGN.md", "heading": "## Loading" }, { "path": "UX.md", "heading": "## 7. Loading" }]
}
JSON
printf '# Design\n\nBefore.\n' > DESIGN.md
printf '# UX\n' > UX.md
cat > web/Page.tsx <<'TSX'
// a comment about animate-spin counts for nothing
import { Loader2 } from "lucide-react";
export function Page({ busy }: { busy: boolean }) {
  const [n] = useState<string>("");
  return (
    <div>
      <p>It doesn't count this</p>
      <button onClick={() => (n > 1 ? go() : null)} disabled={busy}>
        {busy && <Loader2 className="h-4 animate-spin" />}
      </button>
      <Menu.Item icon={<Loader2 />}>Refresh</Menu.Item>
      <section>
        <Loader2
          className={`h-4 ${busy ? "motion-safe:animate-spin" : ""}`}
        />
        <div className="animate-[spin_2s_linear_infinite]" />
      </section>
    </div>
  );
}
TSX
printf '<Loader2 className="animate-spin" />\n' > ui/Pending.tsx
printf '<Loader2 className="animate-spin" />\n' > web/__tests__/Page.test.tsx
printf 'fn main() {\n    eprint!("\\r{}", 1);\n}\n#[cfg(test)]\nmod tests { fn t() { eprint!("\\r"); } }\n' > cli/main.rs
printf 'fn draw() { eprint!("\\r"); }\n' > cli/progress.rs

refuses "a check without a baseline stops" check
passes "audit writes a baseline" audit
says "it splits the classes" "content 2, control 2, terminal 1"
says "it names the line" "web/Page.tsx:9  control that waits without"
refuses "a check fails while a document has no rules" check
says "and names the document" "DESIGN.md: no loading-states block"

passes "adopt writes the rules" adopt
grep -q '^Before\.$' DESIGN.md && ok "text outside the block stays" || bad "text outside the block stays"
grep -q '^## 7\. Loading$' UX.md && ok "each document has its own heading" || bad "each document has its own heading"
grep -q 'Pressed controls: PendingButton from ui' DESIGN.md && ok "the block names the shared parts" || bad "the block names the shared parts"
cp DESIGN.md first.md
passes "adopt runs twice" adopt
cmp -s DESIGN.md first.md && ok "the second run changes nothing" || bad "the second run changes nothing"
passes "check passes on what was audited" check

cat > web/Swap.tsx <<'TSX'
export const Swap = ({ busy }: { busy: boolean }) => (
  <form>
    <p>{busy ? "Saving your work" : "Saved"}</p>
    <PendingButton pending={busy} pendingLabel={busy ? "Restoring" : "Archiving"}>Go</PendingButton>
    <button disabled={busy}>{busy ? "Saving..." : "Save"}</button>
  </form>
);
TSX
refuses "a label swapped inside a button fails the check" check
says "it is the button that is named" "web/Swap.tsx"
run audit --allow-rise
says "text and shared parts beside it count for nothing" "content 2, control 3, terminal 1"
rm web/Swap.tsx
passes "taking it out again lowers the baseline" audit

printf '\nAfter.\n' >> DESIGN.md
sed -i.bak 's/Name the work/Name nothing/' DESIGN.md
refuses "an edited block fails the check" check
says "and says to change the kit" "change the kit, not the block"
echo 2.0.0 > "$TMP/kit/VERSION"
passes "update regenerates the block" update
grep -q 'LOADING-STATES v2.0.0' DESIGN.md && grep -q 'Name the work' DESIGN.md && ok "with the new version" || bad "with the new version"
grep -q '^Before\.$' DESIGN.md && grep -q '^After\.$' DESIGN.md && ok "update leaves the rest alone" || bad "update leaves the rest alone"

printf '<ul><Loader2 className="animate-spin" /></ul>\n' > web/New.tsx
refuses "a new spinner fails the check" check
says "it names the file" "web/New.tsx: 1 spinner where content will be (line 1), 0 allowed"
says "it names the part to use" "Use SkeletonRows from ui."
refuses "audit won't raise the baseline" audit
passes "unless told to" audit --allow-rise
passes "and then the check passes" check
rm web/New.tsx
passes "a fall passes" check
says "and asks to lower the baseline" "Run audit to lower the baseline: content"
passes "audit lowers it" audit
mv web/Page.tsx web/Moved.tsx
refuses "a moved file fails until audited" check
passes "audit accepts a move" audit
passes "and the check passes again" check

sed -i.bak 's/<!-- END LOADING-STATES -->//' UX.md
refuses "a broken block is never written over" adopt
says "and says why" "broken loading-states block"
sed -i.bak 's/"path": "web"/"path": "wbe"/' .loading-states/config.json
refuses "a mistyped folder isn't a pass" check

passes "the samples fit the progress shape" events
printf '{"type":"progress","state":"running","phase":"Working"}\n' > good.ndjson
passes "a program's events can be checked" events good.ndjson
printf '{"type":"progress","state":"running","phase":"Working","seconds_left":5}\n' > bad.ndjson
refuses "time left with nothing behind it is refused" events bad.ndjson
grep -Eq '^[0-9]+\.[0-9]+\.[0-9]+$' "$KIT/VERSION" && grep -q "^## $(cat "$KIT/VERSION")\$" "$KIT/CHANGELOG.md" \
  && ok "the version has a changelog entry" || bad "the version has a changelog entry"

echo
echo "loading-states selftest: $pass passed, $fail failed"
[ "$fail" -eq 0 ]

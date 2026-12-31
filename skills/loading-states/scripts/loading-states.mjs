#!/usr/bin/env node
// Audit, adopt, check and update a project's loading states. No dependencies.
// Run from the project root; see ../SKILL.md.

import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const KIT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const VERSION = readFileSync(join(KIT, "VERSION"), "utf8").trim();
const CONFIG = ".loading-states/config.json";
const BASELINE = ".loading-states/baseline.json";
const CLASSES = ["content", "control", "terminal"];
const CLASS_LABEL = {
  content: "spinner where content will be",
  control: "control that waits without the shared part",
  terminal: "progress drawn outside the shared part",
};

class Stop extends Error {}

const read = (path) => readFileSync(path, "utf8");
const readJson = (path) => {
  try {
    return JSON.parse(read(path));
  } catch (error) {
    throw new Stop(`${path} can't be read: ${error.message}`);
  }
};
const count = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

function loadConfig() {
  if (!existsSync(CONFIG)) {
    throw new Stop(`No ${CONFIG} here. Write one first: ${join(KIT, "references/config.md")} has the fields.`);
  }
  const config = readJson(CONFIG);
  if (!Array.isArray(config.sources) || config.sources.length === 0) {
    throw new Stop(`${CONFIG} needs "sources": at least one folder and its stack.`);
  }
  for (const { path, stack } of config.sources) {
    if (!STACKS[stack]) {
      throw new Stop(`${CONFIG}: no patterns for stack "${stack}". Known: ${Object.keys(STACKS).join(", ")}.`);
    }
    // A mistyped folder would otherwise count nothing and pass forever.
    if (!path || !existsSync(path)) throw new Stop(`${CONFIG}: source folder "${path}" doesn't exist.`);
  }
  return { sharedParts: [], use: {}, rules: [], ...config };
}

// ---------------------------------------------------------------- finding files

const SKIP_DIRS = new Set(["node_modules", "target", "dist", "build", ".next", ".git", "__tests__", "tests"]);
const TEST_FILE = /\.(test|spec|stories)\.[^.]+$/;

function* walk(path, extensions) {
  if (statSync(path).isFile()) {
    if (extensions.some((ext) => path.endsWith(ext)) && !TEST_FILE.test(path)) yield path;
    return;
  }
  for (const entry of readdirSync(path, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
    if (entry.isDirectory() ? SKIP_DIRS.has(entry.name) : !entry.isFile()) continue;
    yield* walk(join(path, entry.name), extensions);
  }
}

const within = (file, parent) => {
  const rel = relative(resolve(parent), resolve(file));
  return rel === "" || (!rel.startsWith("..") && !rel.startsWith(sep));
};

// ---------------------------------------------------------------- patterns

/** Blanks comments but keeps offsets and line breaks. Strings stay: class names live in them. */
function blankComments(text) {
  let out = "";
  let quote = null;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quote) {
      out += c;
      if (c === "\\") out += text[++i] ?? "";
      else if (c === quote || (c === "\n" && quote !== "`")) quote = null;
    } else if (c === "/" && (text[i + 1] === "/" || text[i + 1] === "*") && text[i - 1] !== ":") {
      const block = text[i + 1] === "*";
      const found = text.indexOf(block ? "*/" : "\n", i + 2);
      const end = found < 0 ? text.length : found + (block ? 2 : 0);
      out += text.slice(i, end).replace(/[^\n]/g, " ");
      i = end - 1;
    } else {
      // An apostrophe in JSX text ("doesn't") is not a string: its line end closes it above.
      if (c === '"' || c === "`" || (c === "'" && !/\w/.test(text[i - 1] ?? ""))) quote = c;
      out += c;
    }
  }
  return out;
}

const CONTROL_TAG = /^(a|button|summary|option|Link|\w*Button|\w*MenuItem|\w*\.(Button|Item|Trigger|Close))$/;
const SPINNER_CLASS = /\banimate-spin\b|\banimate-\[[^\]]*spin[^\]]*\]/g;
const SPINNER_TAG = /<(Loader2?|LoaderCircle|LoaderPinwheel|Spinner|CircularProgress)\b/g;

/** `{busy ? "Saving..." : "Save"}`: the control changes width, and says too little. Not in an attribute. */
const SWAPPED_LABEL = /(?<!=)\{[^{}<>?]+\?\s*(["'`])[A-Z][a-z]*ing\b[^"'`]*\1\s*:/g;

/** Tags open at `offset`, outermost first, including a tag whose attributes hold it. */
function openTags(text, offset) {
  const stack = [];
  const tag = /<(\/?)([A-Za-z][\w.]*)?/g;
  tag.lastIndex = 0;
  for (let m = tag.exec(text); m && m.index < offset; m = tag.exec(text)) {
    const [whole, closing, name = ""] = m;
    // `useState<string>` and `a < b` are not tags; `<>` is.
    if (!closing && /[\w$)\]]/.test(text[m.index - 1] ?? "")) continue;
    if (!closing && !name && text[m.index + 1] !== ">") continue;
    if (closing) {
      const at = stack.lastIndexOf(name);
      if (at >= 0) stack.length = at;
      continue;
    }
    const end = tagEnd(text, m.index + whole.length);
    if (end === null || end > offset) {
      stack.push(name);
      continue; // The attributes may hold elements of their own.
    }
    if (text[end - 1] !== "/") stack.push(name);
    // Attributes were read to find the end; an element inside them is closed by now.
    tag.lastIndex = end;
  }
  return stack;
}

/** Where the `>` of an opening tag is, past any braces and strings in its attributes. */
function tagEnd(text, from) {
  let depth = 0;
  let quote = null;
  for (let i = from; i < text.length; i++) {
    const c = text[i];
    if (quote) {
      if (c === quote) quote = null;
    } else if (c === '"' || c === "'" || c === "`") quote = c;
    else if (c === "{") depth++;
    else if (c === "}") depth--;
    else if (c === ">" && depth === 0) return i;
  }
  return null;
}

function react(source) {
  const text = blankComments(source);
  const at = [...text.matchAll(SPINNER_CLASS)].map((m) => m.index);
  for (const m of text.matchAll(SPINNER_TAG)) {
    const end = tagEnd(text, m.index + m[0].length) ?? text.length;
    // An icon that spins is one spinner, already counted by its class.
    if (!at.some((i) => i > m.index && i < end)) at.push(m.index);
  }
  const inControl = (offset) => openTags(text, offset).some((name) => CONTROL_TAG.test(name));
  const spinners = at.map((offset) => ({ offset, kind: inControl(offset) ? "control" : "content" }));
  const swapped = [...text.matchAll(SWAPPED_LABEL)]
    .map((m) => ({ offset: m.index, kind: "control" }))
    // Beside a spinner in the same control it is one wait, already counted.
    .filter(({ offset }) => inControl(offset) && !at.some((i) => i < offset && !text.slice(i, offset).includes("</button")));
  return [...spinners, ...swapped];
}

const TERMINAL = [
  /\bindicatif\b/g,
  /\bspinners?::/g,
  /\be?print!\(\s*"(?:\\r|\\x1b\[2K)/g,
  /[⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏]/gu,
];

function rust(source) {
  const text = blankComments(source).split(/^#\[cfg\(test\)\]/m)[0];
  const lines = new Map();
  for (const pattern of TERMINAL) {
    for (const m of text.matchAll(pattern)) {
      const line = text.lastIndexOf("\n", m.index);
      if (!lines.has(line)) lines.set(line, { offset: m.index, kind: "terminal" });
    }
  }
  return [...lines.values()];
}

const STACKS = {
  react: { extensions: [".tsx", ".jsx"], find: react },
  rust: { extensions: [".rs"], find: rust },
};

function scan(config) {
  const seen = new Set();
  const found = [];
  for (const { path, stack } of config.sources) {
    for (const file of walk(path, STACKS[stack].extensions)) {
      const name = relative(".", file).split(sep).join("/");
      if (seen.has(name) || config.sharedParts.some((part) => within(file, part))) continue;
      seen.add(name);
      const text = read(file);
      for (const { offset, kind } of STACKS[stack].find(text)) {
        found.push({ file: name, line: text.slice(0, offset).split("\n").length, kind });
      }
    }
  }
  return found.sort((a, b) => (a.file < b.file ? -1 : a.file > b.file ? 1 : a.line - b.line));
}

function tally(found) {
  const counts = {};
  for (const kind of CLASSES) {
    const files = {};
    for (const f of found) if (f.kind === kind) files[f.file] = (files[f.file] ?? 0) + 1;
    counts[kind] = { total: Object.values(files).reduce((a, b) => a + b, 0), files };
  }
  return counts;
}

const sentence = (counts) => CLASSES.map((kind) => `${kind} ${counts[kind]?.total ?? 0}`).join(", ");

// ---------------------------------------------------------------- the rules block

const BLOCK = /<!-- BEGIN LOADING-STATES [^\n]*-->\n[\s\S]*?<!-- END LOADING-STATES -->/g;

function block(config, heading) {
  const rules = read(join(KIT, "references/rules.md")).match(/<!-- rules:start -->\n([\s\S]*?)<!-- rules:end -->/);
  if (!rules) throw new Stop("The kit's rules.md has lost its markers.");
  const uses = [
    ["Pressed controls", config.use.control],
    ["Where content will be", config.use.content],
    ["Counted work", config.use.counted],
    ["Terminal", config.use.terminal],
  ].filter(([, part]) => part);
  const body = [
    heading ?? "## Loading",
    "",
    rules[1].trimEnd(),
    ...(uses.length ? ["", "Shared parts here:", "", ...uses.map(([what, part]) => `- ${what}: ${part}`)] : []),
  ].join("\n");
  const hash = createHash("sha256").update(body).digest("hex").slice(0, 8);
  return [
    `<!-- BEGIN LOADING-STATES v${VERSION} hash:${hash} (generated: change the loading-states kit, not this) -->`,
    body,
    "<!-- END LOADING-STATES -->",
  ].join("\n");
}

/** What each document should say, and whether it does. */
function documents(config) {
  return config.rules.map(({ path, heading }) => {
    if (!existsSync(path)) throw new Stop(`${CONFIG}: rules document "${path}" doesn't exist.`);
    const before = read(path);
    const present = before.match(BLOCK) ?? [];
    if (present.length > 1) throw new Stop(`${path} has more than one loading-states block. Delete all but one.`);
    if (present.length === 0 && /(BEGIN|END) LOADING-STATES/.test(before)) {
      throw new Stop(`${path} has a broken loading-states block. Restore both markers, or delete the block.`);
    }
    const wanted = block(config, heading);
    const after = present.length
      ? before.replace(BLOCK, () => wanted)
      : `${before.trimEnd()}${before.trim() ? "\n\n" : ""}${wanted}\n`;
    return { path, before, after, present: present.length === 1 };
  });
}

function writeRules({ mustExist }) {
  const config = loadConfig();
  if (config.rules.length === 0) throw new Stop(`${CONFIG} names no documents under "rules".`);
  const docs = documents(config);
  const missing = docs.filter((doc) => mustExist && !doc.present);
  if (missing.length) {
    throw new Stop(`${missing.map((d) => d.path).join(", ")} has no loading-states block. Run adopt first.`);
  }
  for (const { path, before, after } of docs) {
    if (before === after) console.log(`${path}: already at v${VERSION}`);
    else {
      writeFileSync(path, after);
      console.log(`${path}: rules written at v${VERSION}`);
    }
  }
}

// ---------------------------------------------------------------- commands

function audit(flags) {
  const config = loadConfig();
  const found = scan(config);
  const counts = tally(found);
  const before = existsSync(BASELINE) ? readJson(BASELINE).counts : null;
  for (const { file, line, kind } of found) console.log(`${file}:${line}  ${CLASS_LABEL[kind]}`);
  const raised = before ? CLASSES.filter((kind) => counts[kind].total > (before[kind]?.total ?? 0)) : [];
  if (raised.length && !flags.has("--allow-rise")) {
    throw new Stop(
      `Not written: ${raised.map((k) => `${k} rose from ${before[k]?.total ?? 0} to ${counts[k].total}`).join(", ")}. ` +
        "The baseline only goes down. Use the shared part, or pass --allow-rise and give the reason in the pull request."
    );
  }
  mkdirSync(dirname(BASELINE), { recursive: true });
  writeFileSync(BASELINE, `${JSON.stringify({ kit: VERSION, counts }, null, 2)}\n`);
  console.log(`${BASELINE}: ${sentence(counts)}`);
}

function check() {
  const config = loadConfig();
  if (!existsSync(BASELINE)) throw new Stop(`No ${BASELINE} here. Run audit first and commit it.`);
  const baseline = readJson(BASELINE).counts;
  const found = scan(config);
  const counts = tally(found);
  const problems = [];
  for (const kind of CLASSES) {
    for (const [file, now] of Object.entries(counts[kind].files)) {
      const allowed = baseline[kind]?.files?.[file] ?? 0;
      if (now <= allowed) continue;
      const lines = found.filter((f) => f.kind === kind && f.file === file).map((f) => f.line);
      problems.push(
        `${file}: ${count(now, CLASS_LABEL[kind], CLASS_LABEL[kind])} (line ${lines.join(", ")}), ${allowed} allowed.` +
          (config.use[kind] ? ` Use ${config.use[kind]}.` : "")
      );
    }
  }
  for (const { path, before, after, present } of documents(config)) {
    if (!present) problems.push(`${path}: no loading-states block. Run adopt.`);
    else if (before !== after) {
      problems.push(`${path}: its loading-states block isn't the kit's (v${VERSION}). Run update; change the kit, not the block.`);
    }
  }
  if (problems.length) throw new Stop(`loading-states check failed\n${problems.map((p) => `  ${p}`).join("\n")}`);
  const spare = CLASSES.filter((kind) => counts[kind].total < (baseline[kind]?.total ?? 0));
  console.log(`loading-states: ok (${sentence(counts)})`);
  if (spare.length) console.log(`The count went down. Run audit to lower the baseline: ${spare.join(", ")}.`);
}

// ---------------------------------------------------------------- the progress shape

/** The part of JSON Schema that progress.schema.json uses. An unknown keyword is an error, not a pass. */
export function violations(schema, value, at = "event") {
  const out = [];
  const isObject = typeof value === "object" && value !== null && !Array.isArray(value);
  const types = {
    object: isObject,
    string: typeof value === "string",
    integer: Number.isInteger(value),
    number: typeof value === "number",
  };
  for (const [keyword, rule] of Object.entries(schema)) {
    if (["$schema", "$id", "title", "description"].includes(keyword)) continue;
    else if (keyword === "type") types[rule] || out.push(`${at} must be of type ${rule}`);
    else if (keyword === "const") value === rule || out.push(`${at} must be ${JSON.stringify(rule)}`);
    else if (keyword === "enum") rule.includes(value) || out.push(`${at} must be one of ${rule.join(", ")}`);
    else if (keyword === "minLength") typeof value !== "string" || value.length >= rule || out.push(`${at} is too short`);
    else if (keyword === "minimum") typeof value !== "number" || value >= rule || out.push(`${at} is below ${rule}`);
    else if (keyword === "exclusiveMinimum") typeof value !== "number" || value > rule || out.push(`${at} must be above ${rule}`);
    else if (keyword === "anyOf") rule.some((s) => violations(s, value, at).length === 0) || out.push(`${at} fits none of the allowed forms`);
    else if (keyword === "required") {
      if (isObject) for (const key of rule) key in value || out.push(`${at} has no "${key}"`);
    } else if (keyword === "properties") {
      if (isObject) for (const [key, s] of Object.entries(rule)) if (key in value) out.push(...violations(s, value[key], `${at}.${key}`));
    } else if (keyword === "dependentRequired") {
      if (isObject) for (const [key, needs] of Object.entries(rule)) if (key in value) for (const n of needs) n in value || out.push(`${at}.${key} needs "${n}"`);
    } else if (keyword === "dependentSchemas") {
      if (isObject) for (const [key, s] of Object.entries(rule)) if (key in value) out.push(...violations(s, value, `${at} with "${key}"`));
    } else throw new Stop(`progress.schema.json uses "${keyword}", which this script can't check`);
  }
  return out;
}

/** Without files: the kit's own samples. With files: one event per line, as a program writes them. */
function events(files) {
  const schema = readJson(join(KIT, "schema/progress.schema.json"));
  const problems = [];
  let checked = 0;
  const expect = (label, event, valid) => {
    checked++;
    const wrong = violations(schema, event);
    if (valid && wrong.length) problems.push(`${label}: ${wrong.join("; ")}`);
    if (!valid && !wrong.length) problems.push(`${label}: accepted, but shouldn't be`);
  };
  if (files.length === 0) {
    const samples = readJson(join(KIT, "schema/samples.json"));
    samples.valid.forEach((event, i) => expect(`valid sample ${i + 1}`, event, true));
    samples.invalid.forEach(({ why, event }) => expect(`invalid sample (${why})`, event, false));
  }
  for (const file of files) {
    read(file === "-" ? 0 : file).split("\n").forEach((line, i) => {
      if (!line.trim()) return;
      let event;
      try {
        event = JSON.parse(line);
      } catch {
        problems.push(`${file}:${i + 1}: not JSON`);
        return;
      }
      expect(`${file}:${i + 1}`, event, true);
    });
  }
  if (problems.length) throw new Stop(`Progress events don't fit the shape\n${problems.map((p) => `  ${p}`).join("\n")}`);
  console.log(`progress events: ${checked} ok`);
}

const USAGE = `loading-states ${VERSION}

  audit [--allow-rise]  count what is here and write ${BASELINE}
  adopt                 write the rules into the documents named in ${CONFIG}
  check                 fail if a count rose or a rules block was edited
  update                regenerate the rules blocks from this version of the kit
  events [file | -]     check progress events, one per line, against the shape
`;

const [command, ...rest] = process.argv.slice(2);
const flags = new Set(rest.filter((arg) => arg.startsWith("--")));
try {
  if (command === "audit") audit(flags);
  else if (command === "adopt") writeRules({ mustExist: false });
  else if (command === "check") check();
  else if (command === "update") writeRules({ mustExist: true });
  else if (command === "events") events(rest.filter((arg) => !arg.startsWith("--")));
  else {
    process.stdout.write(USAGE);
    process.exitCode = command && command !== "help" && command !== "--help" ? 2 : 0;
  }
} catch (error) {
  if (!(error instanceof Stop)) throw error;
  console.error(error.message);
  process.exitCode = 1;
}

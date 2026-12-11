// Builds manifest.json and plugin.js at the repository root from src/ and icons-dl/.
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const out = here;

// Icons keep their paths; only the outer size and class attributes go, so CSS sizes them.
const icons = {};
for (const file of readdirSync(join(here, "icons-dl")).filter((f) => f.endsWith(".svg"))) {
  const name = file.replace(/\.svg$/, "").replace(/-original$/, "");
  icons[name] = readFileSync(join(here, "icons-dl", file), "utf8")
    .replace(/<\?xml[^>]*\?>/, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<title>[\s\S]*?<\/title>/, "")
    .replace(/(<svg[^>]*?)\s+width="[^"]*"/, "$1")
    .replace(/(<svg[^>]*?)\s+height="[^"]*"/, "$1")
    .replace(/(<svg[^>]*?)\s+class="[^"]*"/, "$1")
    .replace(/\s*\n\s*/g, " ")
    .trim();
  if (/<script|\son[a-z]+=|javascript:|<foreignObject/i.test(icons[name])) throw new Error(`Unsafe SVG: ${file}`);
}

const source = readFileSync(join(here, "src", "plugin.src.js"), "utf8");
if (!source.includes('"__ICONS__"')) throw new Error("Icon placeholder missing");
writeFileSync(join(out, "plugin.js"), source.replace('"__ICONS__"', JSON.stringify(icons)));

// Buzz allows at most 16 declared arguments of at most 1024 bytes each, so the
// helper goes in as parts that the shell joins again before running it.
// Comment-only lines and indentation are dropped to keep the manifest compact while keeping src/helper.sh readable.
const helper = readFileSync(join(here, "src", "helper.sh"), "utf8")
  .split("\n").map((line) => line.replace(/^[ \t]+/, "")).filter((line) => line && !line.startsWith("#")).join("\n");
const parts = [];
let part = "";
for (const line of helper.split(/(?<=\n)/)) {
  if (Buffer.byteLength(part + line) > 1000) { parts.push(part); part = ""; }
  if (Buffer.byteLength(line) > 1000) throw new Error(`Helper line too long: ${line.slice(0, 60)}`);
  part += line;
}
if (part) parts.push(part);
if (parts.length > 13) throw new Error(`Helper needs ${parts.length} parts; at most 13 fit`);
const joiner = `s="${parts.map((_, i) => `\${${i + 1}}`).join("")}"; shift ${parts.length}; eval "$s"`;
const processArgs = ["-c", joiner, "wt", ...parts];

// The same checks Buzz runs on install (crates/plugin-manager valid_program, valid_id).
const validId = (id) => /^[a-z][a-z0-9.-]{0,79}$/.test(id) && !id.split(/[.-]/).some((x) => !x);
const validProgram = (program, args) =>
  /^[A-Za-z0-9._-]{1,80}$/.test(program) && args.length <= 16 && args.every((a) => Buffer.byteLength(a) <= 1024 && !a.includes("\0"));
if (!validId("wt") || !validProgram("sh", processArgs)) throw new Error("Process declaration would be rejected by Buzz");

const description = "See every git worktree on your machine: its branch, status, agent and size. Open it in your editor, hand off external worktrees to Buzz agents, or clean up finished ones.";
if (Buffer.byteLength(description) > 280) throw new Error("Description over 280 bytes");

writeFileSync(
  join(out, "manifest.json"),
  `${JSON.stringify(
    {
      id: "pyus13.worktrees",
      name: "Worktrees",
      apiVersion: 1,
      description,
      updates: { defaultEnabled: true },
      discovery: {
        category: "developer-tools-and-integrations",
        tags: ["code", "git", "worktrees", "productivity"],
      },
      host: {
        processes: [{ id: "wt", program: "sh", args: processArgs }],
      },
    },
    null,
    2,
  )}\n`,
);
console.log(`Built ${out} (helper in ${parts.length} parts, largest ${Math.max(...parts.map((p) => Buffer.byteLength(p)))} bytes): plugin.js ${Buffer.byteLength(readFileSync(join(out, "plugin.js")))} bytes, ${Object.keys(icons).length} icons`);

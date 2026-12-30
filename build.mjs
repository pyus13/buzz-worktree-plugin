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

// Discovery and deletion must agree on the allowed build directories.
const buildDirs = ["node_modules", "build", ".gradle", "target", ".dart_tool", "Pods", ".next", "dist", "DerivedData"];

// Buzz allows at most 16 declared arguments of at most 1024 bytes each, so the
// helper goes in as parts that the shell joins again before running it.
// Comment-only lines and indentation are dropped to keep the manifest compact while keeping src/helper.sh readable.
function processFor(id, file) {
  const helper = readFileSync(join(here, "src", file), "utf8")
    .replace("__BUILD_NAMES__", buildDirs.map(name => "-name " + name).join(" -o "))
    .replace("__BUILD_PATTERN__", buildDirs.join("|"))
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
  return { id, program: "sh", args: ["-c", joiner, id, ...parts] };
}
const processes = [processFor("wt", "helper.sh"), processFor("cleanup", "cleanup.sh")];

// The same checks Buzz runs on install (crates/plugin-manager valid_program, valid_id).
const validId = (id) => /^[a-z][a-z0-9.-]{0,79}$/.test(id) && !id.split(/[.-]/).some((x) => !x);
const validProgram = (program, args) =>
  /^[A-Za-z0-9._-]{1,80}$/.test(program) && args.length <= 16 && args.every((a) => Buffer.byteLength(a) <= 1024 && !a.includes("\0"));
if (processes.some(({ id, args }) => !validId(id) || !validProgram("sh", args))) throw new Error("Process declaration would be rejected by Buzz");

const description = "Find Git worktrees by project, branch, pull request or Buzz chat. Open the folder, continue with an agent, or review finished checkouts before removing them.";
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
        processes,
      },
    },
    null,
    2,
  )}\n`,
);
console.log(`Built ${out} (${processes.length} helpers, largest ${Math.max(...processes.flatMap(p => p.args.map(a => Buffer.byteLength(a))))} bytes): plugin.js ${Buffer.byteLength(readFileSync(join(out, "plugin.js")))} bytes, ${Object.keys(icons).length} icons`);

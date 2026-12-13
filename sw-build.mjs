import fs from "node:fs";
import { createHash } from "node:crypto";
const names = fs
  .readdirSync("dist", { recursive: true })
  .filter((x) => x !== "NOTICE.txt" && fs.statSync("dist/" + x).isFile())
  .sort();
const hash = createHash("sha256");
names.forEach((n) => hash.update(n).update(fs.readFileSync("dist/" + n)));
const code = fs.readFileSync("worker.js", "utf8");
fs.writeFileSync(
  "dist/sw.js",
  "const files=" +
    JSON.stringify(names) +
    ',revision="' +
    hash.update(code).digest("hex").slice(0, 16) +
    '";\n' +
    code,
);

import fs from "node:fs";
import path from "node:path";
import { marked } from "marked";

const root = path.resolve(import.meta.dirname, "..");
const outputPath = path.join(root, process.argv[2] ?? "dist", "legal.html");

const template = fs.readFileSync(path.join(root, "scripts/legal.html"), "utf8");
const markdown = fs.readFileSync(path.join(root, "LEGAL.md"), "utf8");
const content = marked.parse(markdown, { async: false });

fs.writeFileSync(
  outputPath,
  template.replace("<!-- LEGAL.md -->", () => content),
);

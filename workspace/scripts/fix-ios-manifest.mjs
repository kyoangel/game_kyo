import { readFileSync, writeFileSync } from "node:fs";

const prefix = "/merge10/";
const stripPrefix = (path) => (path.startsWith(prefix) ? "./" + path.slice(prefix.length) : path);

// The public manifests point to the deployed PWA. Capacitor needs bundle-relative paths.
for (const name of ["manifest.json", "manifest-en.json"]) {
  const path = new URL(`../dist-ios/${name}`, import.meta.url);
  const manifest = JSON.parse(readFileSync(path, "utf-8"));
  manifest.start_url = "./";
  manifest.scope = "./";
  manifest.icons = manifest.icons.map((icon) => ({ ...icon, src: stripPrefix(icon.src) }));
  writeFileSync(path, JSON.stringify(manifest, null, 2) + "\n");
  console.log(`Fixed dist-ios/${name} paths for native bundling`);
}

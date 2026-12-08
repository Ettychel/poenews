import fs from "node:fs";
import "./build-patch-preview-snapshot.mjs";

fs.copyFileSync("patch-1.0.html", "atlas.html");

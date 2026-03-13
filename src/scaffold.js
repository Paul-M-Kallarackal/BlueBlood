// Scaffold — helps create a new project inspired by a PH product

import fs from "fs";
import path from "path";

import { homedir } from "os";

const GITHUB_DIR = process.env.BLUEBLOOD_REPOS_DIR || path.join(homedir(), "Documents", "GitHub");

export function scaffoldProject(product, projectName) {
  const dirName = projectName || slugify(product.name);
  const projectPath = path.join(GITHUB_DIR, dirName);

  if (fs.existsSync(projectPath)) {
    console.log(`Directory ${projectPath} already exists. Skipping scaffold.`);
    return { path: projectPath, created: false };
  }

  fs.mkdirSync(projectPath, { recursive: true });

  // Create a CLAUDE.md with context about the inspiration
  const claudeMd = `# ${dirName}

## Inspiration
- **Product:** ${product.name}
- **Tagline:** ${product.tagline}
- **URL:** ${product.url}
- **Website:** ${product.website || "N/A"}
- **Topics:** ${product.topics.join(", ")}
- **Discovered via:** BlueBlood daily digest

## Notes
<!-- Add your implementation notes here -->
`;

  fs.writeFileSync(path.join(projectPath, "CLAUDE.md"), claudeMd, "utf-8");

  // Create a basic README
  const readme = `# ${dirName}

Inspired by [${product.name}](${product.url}) — ${product.tagline}

## Getting Started

TODO: Add setup instructions
`;

  fs.writeFileSync(path.join(projectPath, "README.md"), readme, "utf-8");

  console.log(`Scaffolded project at ${projectPath}`);
  return { path: projectPath, created: true };
}

function slugify(str) {
  return str
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

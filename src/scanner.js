// Context scanner — reads the user's workspace to build a profile
// Scans: GitHub repos, Claude memory files, CLAUDE.md files, recent docs

import fs from "fs";
import path from "path";

import { homedir } from "os";

// Configurable via env vars or sensible defaults
const GITHUB_DIR = process.env.BLUEBLOOD_REPOS_DIR || path.join(homedir(), "Documents", "GitHub");
const CLAUDE_DIR = process.env.BLUEBLOOD_CLAUDE_DIR || path.join(homedir(), ".claude");

// Scan all repo directories for package.json, CLAUDE.md, README
function scanRepos() {
  const repos = [];
  try {
    const entries = fs.readdirSync(GITHUB_DIR, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      const repoPath = path.join(GITHUB_DIR, entry.name);
      const repo = { name: entry.name, techs: [], description: "" };

      // Read package.json for dependencies
      const pkgPath = path.join(repoPath, "package.json");
      if (fs.existsSync(pkgPath)) {
        try {
          const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf-8"));
          repo.description = pkg.description || "";
          const deps = {
            ...pkg.dependencies,
            ...pkg.devDependencies,
          };
          repo.techs = Object.keys(deps || {});
        } catch {}
      }

      // Read requirements.txt for Python deps
      const reqPath = path.join(repoPath, "requirements.txt");
      if (fs.existsSync(reqPath)) {
        try {
          const lines = fs.readFileSync(reqPath, "utf-8").split("\n");
          repo.techs.push(
            ...lines
              .map((l) => l.split("==")[0].split(">=")[0].trim())
              .filter(Boolean)
          );
        } catch {}
      }

      // Check for CLAUDE.md
      const claudeMd = path.join(repoPath, "CLAUDE.md");
      if (fs.existsSync(claudeMd)) {
        try {
          repo.claudeContext = fs
            .readFileSync(claudeMd, "utf-8")
            .slice(0, 500);
        } catch {}
      }

      repos.push(repo);
    }
  } catch {}
  return repos;
}

// Scan Claude memory and project files
function scanClaudeMemory() {
  const memories = [];

  // Global CLAUDE.md
  const globalClaude = path.join(CLAUDE_DIR, "CLAUDE.md");
  if (fs.existsSync(globalClaude)) {
    try {
      memories.push({
        source: "global-claude-md",
        content: fs.readFileSync(globalClaude, "utf-8").slice(0, 1000),
      });
    } catch {}
  }

  // Memory files in projects
  const projectsDir = path.join(CLAUDE_DIR, "projects");
  if (fs.existsSync(projectsDir)) {
    try {
      walkDir(projectsDir, (filePath) => {
        if (
          filePath.endsWith(".md") &&
          (filePath.includes("memory") || filePath.includes("MEMORY"))
        ) {
          try {
            memories.push({
              source: path.relative(projectsDir, filePath),
              content: fs.readFileSync(filePath, "utf-8").slice(0, 1000),
            });
          } catch {}
        }
      });
    } catch {}
  }

  return memories;
}

function walkDir(dir, callback, depth = 0) {
  if (depth > 4) return; // limit depth
  try {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walkDir(full, callback, depth + 1);
      } else {
        callback(full);
      }
    }
  } catch {}
}

// Build a unified context profile
export function buildContext() {
  const repos = scanRepos();
  const memories = scanClaudeMemory();

  // Extract unique tech stack keywords
  const allTechs = new Set();
  for (const repo of repos) {
    for (const tech of repo.techs) {
      allTechs.add(tech.toLowerCase());
    }
  }

  // Extract interest keywords from memory content
  const interestKeywords = new Set();
  const memoryText = memories.map((m) => m.content).join(" ");
  // Pull out capitalized proper nouns and tech terms
  const words = memoryText.match(/\b[A-Z][a-zA-Z0-9]+\b/g) || [];
  for (const w of words) {
    if (w.length > 2) interestKeywords.add(w.toLowerCase());
  }

  return {
    repos: repos.map((r) => ({
      name: r.name,
      techs: r.techs.slice(0, 20),
      description: r.description,
    })),
    techStack: [...allTechs],
    interests: [...interestKeywords],
    memorySnippets: memories.map((m) => ({
      source: m.source,
      excerpt: m.content.slice(0, 300),
    })),
  };
}

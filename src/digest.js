// Digest generator — creates a daily markdown report

import fs from "fs";
import path from "path";

const __dirname_digest = path.dirname(new URL(import.meta.url).pathname).replace(/^\/([A-Z]:)/, "$1");
const DIGESTS_DIR = process.env.BLUEBLOOD_DIGESTS_DIR || path.resolve(__dirname_digest, "..", "digests");

export function generateDigest(classifiedProducts, context) {
  const now = new Date();
  const dateStr = now.toISOString().split("T")[0];
  const timeStr = now.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
  });

  const high = classifiedProducts.filter((p) => p.relevance === "high");
  const medium = classifiedProducts.filter((p) => p.relevance === "medium");
  const low = classifiedProducts.filter((p) => p.relevance === "low");

  let md = `# BlueBlood Daily Digest — ${dateStr}\n`;
  md += `> Generated at ${timeStr} | ${classifiedProducts.length} products scanned\n\n`;

  if (high.length > 0) {
    md += `## Highly Relevant (${high.length})\n`;
    md += `*These match your tech stack and interests closely.*\n\n`;
    for (const p of high) {
      md += formatProduct(p);
    }
  }

  if (medium.length > 0) {
    md += `## Worth a Look (${medium.length})\n\n`;
    for (const p of medium) {
      md += formatProduct(p);
    }
  }

  if (low.length > 0) {
    md += `## Other Launches (${low.length})\n\n`;
    for (const p of low) {
      md += formatProductCompact(p);
    }
  }

  // Action items section
  if (high.length > 0) {
    md += `\n## Suggested Actions\n\n`;
    for (const p of high) {
      md += `- [ ] **${p.name}** — Explore ${p.website || p.url}\n`;
      if (p.topics.some((t) => t.toLowerCase().includes("open source"))) {
        md += `  - [ ] Check GitHub repo for integration potential\n`;
      }
      if (
        p.reasons.some(
          (r) => r.includes("uses") && !r.includes("interest")
        )
      ) {
        md += `  - [ ] Consider adding to current project stack\n`;
      }
    }
    md += `\n`;
  }

  // Context summary
  md += `---\n`;
  md += `*Classified against ${context.repos.length} repos | ${context.techStack.length} known techs | ${context.interests.length} interest keywords*\n`;

  return { content: md, dateStr };
}

export function saveDigest(content, dateStr) {
  if (!fs.existsSync(DIGESTS_DIR)) {
    fs.mkdirSync(DIGESTS_DIR, { recursive: true });
  }
  const filePath = path.join(DIGESTS_DIR, `${dateStr}.md`);
  fs.writeFileSync(filePath, content, "utf-8");
  return filePath;
}

function formatProduct(p) {
  let out = `### ${p.name} — ${p.votes} votes\n`;
  out += `> ${p.tagline}\n\n`;
  if (p.description) {
    out += `${p.description.slice(0, 200)}\n\n`;
  }
  out += `- **Link:** ${p.url}\n`;
  if (p.website) out += `- **Website:** ${p.website}\n`;
  out += `- **Topics:** ${p.topics.join(", ") || "none"}\n`;
  out += `- **Relevance:** ${p.relevance} (score: ${p.relevanceScore})\n`;
  if (p.reasons.length > 0) {
    out += `- **Why:** ${p.reasons.join("; ")}\n`;
  }
  out += `\n`;
  return out;
}

function formatProductCompact(p) {
  return `- **${p.name}** (${p.votes} votes) — ${p.tagline} | [link](${p.url})\n`;
}

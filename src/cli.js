#!/usr/bin/env node

// BlueBlood CLI — daily Product Hunt scout for your workspace
// Usage:
//   node src/cli.js digest          — fetch today's top 10, classify, save digest
//   node src/cli.js scout           — quick print of today's top products
//   node src/cli.js scaffold <name> — scaffold a project inspired by a PH product
//   node src/cli.js context         — show your detected workspace context

import { Command } from "commander";
import dotenv from "dotenv";
import path from "path";
import fs from "fs";
import { fetchTopProducts } from "./producthunt.js";
import { buildContext } from "./scanner.js";
import { classifyProducts } from "./classifier.js";
import { generateDigest, saveDigest } from "./digest.js";
import { scaffoldProject } from "./scaffold.js";

// Load .env from project root (wherever the package is installed)
const __dirname_cli = path.dirname(new URL(import.meta.url).pathname).replace(/^\/([A-Z]:)/, "$1");
dotenv.config({ path: path.resolve(__dirname_cli, "..", ".env") });

const program = new Command();

program
  .name("blueblood")
  .description(
    "Daily Product Hunt scout — auto-fetches top products, classifies by your workspace context"
  )
  .version("1.0.0");

// ── digest ──────────────────────────────────────────────
program
  .command("digest")
  .description("Fetch today's top 10 products, classify them, and save a digest")
  .option("-n, --count <number>", "number of products to fetch", "10")
  .action(async (opts) => {
    try {
      const token = process.env.PRODUCTHUNT_TOKEN;
      if (!token) {
        console.error(
          "Missing PRODUCTHUNT_TOKEN. Add it to BlueBlood/.env\n" +
            "Get one at: https://www.producthunt.com/v2/oauth/applications"
        );
        process.exit(1);
      }

      console.log("Scanning workspace context...");
      const context = buildContext();
      console.log(
        `Found ${context.repos.length} repos, ${context.techStack.length} techs, ${context.interests.length} interest keywords`
      );

      console.log(`\nFetching top ${opts.count} products from Product Hunt...`);
      const products = await fetchTopProducts(token, parseInt(opts.count));

      if (products.length === 0) {
        console.log("No products found for today yet. Try again later.");
        return;
      }

      console.log(`Got ${products.length} products. Classifying...\n`);
      const classified = classifyProducts(products, context);

      // Sort by relevance score descending
      classified.sort((a, b) => b.relevanceScore - a.relevanceScore);

      const { content, dateStr } = generateDigest(classified, context);
      const filePath = saveDigest(content, dateStr);

      console.log(`Digest saved to: ${filePath}\n`);

      // Print summary to console
      const high = classified.filter((p) => p.relevance === "high");
      const medium = classified.filter((p) => p.relevance === "medium");

      if (high.length > 0) {
        console.log(`Highly relevant (${high.length}):`);
        for (const p of high) {
          console.log(`  ${p.name} (${p.votes} votes) — ${p.tagline}`);
          console.log(`    Why: ${p.reasons.join("; ")}`);
        }
      }
      if (medium.length > 0) {
        console.log(`\nWorth a look (${medium.length}):`);
        for (const p of medium) {
          console.log(`  ${p.name} (${p.votes} votes) — ${p.tagline}`);
        }
      }

      console.log(
        `\nTotal: ${high.length} high, ${medium.length} medium, ${classified.length - high.length - medium.length} low relevance`
      );
    } catch (err) {
      console.error("Error:", err.message);
      process.exit(1);
    }
  });

// ── scout ───────────────────────────────────────────────
program
  .command("scout")
  .description("Quick view of today's top Product Hunt launches")
  .option("-n, --count <number>", "number of products", "10")
  .action(async (opts) => {
    try {
      const token = process.env.PRODUCTHUNT_TOKEN;
      if (!token) {
        console.error(
          "Missing PRODUCTHUNT_TOKEN. Add it to BlueBlood/.env"
        );
        process.exit(1);
      }

      const products = await fetchTopProducts(token, parseInt(opts.count));

      if (products.length === 0) {
        console.log("No products found for today yet.");
        return;
      }

      console.log(`\nTop ${products.length} on Product Hunt today:\n`);
      for (let i = 0; i < products.length; i++) {
        const p = products[i];
        console.log(`${i + 1}. ${p.name} — ${p.votes} votes`);
        console.log(`   ${p.tagline}`);
        console.log(`   ${p.url}`);
        if (p.topics.length) console.log(`   Topics: ${p.topics.join(", ")}`);
        console.log();
      }
    } catch (err) {
      console.error("Error:", err.message);
      process.exit(1);
    }
  });

// ── scaffold ────────────────────────────────────────────
program
  .command("scaffold")
  .description("Scaffold a new project inspired by a Product Hunt product")
  .argument("<product-slug>", "Product Hunt product slug or name")
  .option("--name <name>", "custom project directory name")
  .action(async (slug, opts) => {
    try {
      const token = process.env.PRODUCTHUNT_TOKEN;
      if (!token) {
        console.error(
          "Missing PRODUCTHUNT_TOKEN. Add it to BlueBlood/.env"
        );
        process.exit(1);
      }

      // Fetch today's products and find matching one
      const products = await fetchTopProducts(token, 20);
      const match = products.find(
        (p) =>
          p.slug === slug ||
          p.name.toLowerCase() === slug.toLowerCase() ||
          p.name.toLowerCase().includes(slug.toLowerCase())
      );

      if (!match) {
        console.error(
          `Product "${slug}" not found in today's launches. Available:`
        );
        for (const p of products) {
          console.log(`  - ${p.name} (slug: ${p.slug})`);
        }
        process.exit(1);
      }

      const result = scaffoldProject(match, opts.name);
      if (result.created) {
        console.log(`\nProject scaffolded at: ${result.path}`);
        console.log("Created: CLAUDE.md, README.md");
        console.log(
          "\nNext steps:\n  cd " +
            path.basename(result.path) +
            "\n  npm init -y\n  # start building!"
        );
      }
    } catch (err) {
      console.error("Error:", err.message);
      process.exit(1);
    }
  });

// ── context ─────────────────────────────────────────────
program
  .command("context")
  .description("Show detected workspace context (repos, tech stack, interests)")
  .action(() => {
    const context = buildContext();

    console.log(`\nWorkspace Context\n${"=".repeat(40)}`);
    console.log(`\nRepos (${context.repos.length}):`);
    for (const r of context.repos) {
      const techs = r.techs.length > 0 ? ` [${r.techs.slice(0, 5).join(", ")}]` : "";
      console.log(`  ${r.name}${techs}`);
    }

    console.log(`\nTech Stack (${context.techStack.length}):`);
    console.log(`  ${context.techStack.slice(0, 30).join(", ")}`);

    console.log(`\nInterest Keywords (${context.interests.length}):`);
    console.log(`  ${context.interests.slice(0, 20).join(", ")}`);

    if (context.memorySnippets.length > 0) {
      console.log(`\nMemory Sources (${context.memorySnippets.length}):`);
      for (const m of context.memorySnippets) {
        console.log(`  ${m.source}`);
      }
    }
  });

program.parse();

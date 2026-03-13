# BlueBlood

Daily Product Hunt scout that auto-fetches top products, classifies them against your workspace context, and helps you act on discoveries.

## Architecture

```
src/
  cli.js          — Commander-based CLI entry point
  producthunt.js  — Product Hunt GraphQL API client (v2)
  scanner.js      — Workspace context scanner (repos, CLAUDE.md, memory files)
  classifier.js   — Scores products against your tech stack & interests
  digest.js       — Generates daily markdown reports
  scaffold.js     — Scaffolds new projects from PH discoveries
digests/          — Daily digest markdown files (YYYY-MM-DD.md)
```

## Commands

```bash
node src/cli.js digest           # Full daily digest (fetch + classify + save)
node src/cli.js scout            # Quick print of today's top products
node src/cli.js scaffold <slug>  # Scaffold a project from a PH product
node src/cli.js context          # Show detected workspace context
```

## Setup

1. Get a Product Hunt developer token from https://www.producthunt.com/v2/oauth/applications
2. Copy `.env.example` to `.env` and add your token
3. Run `node src/cli.js digest`

## Scheduled Task

A Claude Code scheduled task `blueblood-daily-digest` runs weekdays at 8 AM to auto-generate the digest.

## How Classification Works

The classifier scores each product by:
- **Tech stack match (+3):** Product mentions a dependency from your repos
- **Interest keyword match (+2):** Product matches terms from your Claude memory
- **Relevant topic (+1):** Product tagged with dev-relevant categories
- **Traction bonus (+1-2):** High vote count signals quality

Score >= 6 = **high relevance**, >= 3 = **medium**, else **low**.

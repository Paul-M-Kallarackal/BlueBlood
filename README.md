# BlueBlood

Daily Product Hunt scout that auto-fetches top products, classifies them against your workspace context, and helps you act on discoveries.

## What it does

- Fetches today's top Product Hunt launches via the GraphQL API
- Scans your local repos to build a tech stack profile (package.json, requirements.txt)
- Reads your Claude Code memory files to understand your interests
- Scores and classifies each product as **high**, **medium**, or **low** relevance
- Generates a daily markdown digest with action items
- Scaffolds new project directories from interesting discoveries

## Quick start

```bash
git clone https://github.com/your-username/blueblood.git
cd blueblood
npm install
```

### Get a Product Hunt API token

1. Go to [producthunt.com/v2/oauth/applications](https://www.producthunt.com/v2/oauth/applications)
2. Create a new application (use `https://localhost` as the redirect URI)
3. Copy the **Developer Token** from the app dashboard

```bash
cp .env.example .env
# Add your token to .env
```

### Run it

```bash
# Full daily digest — fetch, classify, save
npx blueblood digest

# Quick print of today's top launches
npx blueblood scout

# Scaffold a project from a PH product
npx blueblood scaffold <product-slug>

# Show your detected workspace context
npx blueblood context
```

## How classification works

The classifier scores each product against your local workspace:

| Signal | Points | Example |
|--------|--------|---------|
| Tech stack match | +3 | Product mentions `react`, you have it in package.json |
| Interest keyword match | +2 | Product matches terms from your Claude memory |
| Relevant topic | +1 | Tagged with "developer tools", "open source", etc. |
| Traction bonus | +1–2 | 100+ or 200+ votes |

**Score >= 6** = high relevance, **>= 3** = medium, else low.

## Environment variables

| Variable | Required | Description |
|----------|----------|-------------|
| `PRODUCTHUNT_TOKEN` | Yes | Product Hunt developer token |
| `BLUEBLOOD_REPOS_DIR` | No | Path to your repos directory (default: `~/Documents/GitHub`) |
| `BLUEBLOOD_CLAUDE_DIR` | No | Path to your `.claude` directory (default: `~/.claude`) |
| `BLUEBLOOD_DIGESTS_DIR` | No | Where to save digest files (default: `./digests`) |

## OpenClaw plugin (WhatsApp delivery)

BlueBlood ships with an [OpenClaw](https://openclaw.com) skill that delivers yesterday's top products to your WhatsApp every morning.

### Install the skill

```bash
# Copy the skill into your OpenClaw skills directory
cp -r skills/producthunt-daily ~/.openclaw/skills/producthunt-daily
```

### Set your token

Tell OpenClaw your Product Hunt token:

> "Set my PRODUCTHUNT_TOKEN to `ph_xxx`"

Or export it in your shell before starting OpenClaw.

### Schedule it

Tell OpenClaw to run it daily:

> "Run producthunt-daily every morning at 8am"

The skill fetches yesterday's top launches and sends a WhatsApp-formatted digest directly to your chat.

### Customize

- `PH_COUNT` — number of products to include (default: 10)

## Project structure

```
src/
  cli.js          — Commander-based CLI entry point
  producthunt.js  — Product Hunt GraphQL API client (v2)
  scanner.js      — Workspace context scanner
  classifier.js   — Scores products against your tech stack
  digest.js       — Generates daily markdown reports
  scaffold.js     — Scaffolds new projects from discoveries
skills/
  producthunt-daily/
    SKILL.md      — OpenClaw skill definition
    fetch.js      — Standalone fetcher for WhatsApp delivery
digests/          — Generated daily digests (gitignored)
```

## License

MIT

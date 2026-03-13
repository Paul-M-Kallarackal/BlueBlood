---
name: producthunt-daily
description: Fetches yesterday's top Product Hunt products and sends a formatted digest to WhatsApp
metadata: {"openclaw":{"requires":{"bins":["node"]},"emoji":"🚀"}}
---

# Product Hunt Daily Digest

Fetches yesterday's top-ranking Product Hunt launches and sends the summary to the user via WhatsApp.

## When to run

- Every morning (schedule via cron or OpenClaw scheduler)
- When the user asks for Product Hunt updates

## Steps

1. Check if `PRODUCTHUNT_TOKEN` is set in the environment. If it is NOT set, ask the user to provide their Product Hunt API token. They can get one at https://www.producthunt.com/v2/oauth/applications. Once provided, pass it as an env var to the script.

2. Run the fetch script to get yesterday's top products:

```bash
PRODUCTHUNT_TOKEN="<token>" PH_COUNT="${PH_COUNT:-10}" node {baseDir}/fetch.js
```

3. Take the full output from the script and send it as a WhatsApp message to the user. The output is already formatted for WhatsApp with bold markers (`*text*`), italics (`_text_`), and links. Send it as-is — do not reformat.

## Configuration

- `PH_COUNT` — optional, number of products to include (default: 10)

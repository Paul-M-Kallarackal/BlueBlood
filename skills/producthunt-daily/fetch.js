#!/usr/bin/env node
// Fetches yesterday's top Product Hunt products and prints a WhatsApp-ready summary

const API_URL = "https://api.producthunt.com/v2/api/graphql";

const POSTS_QUERY = `
  query GetTopPosts($first: Int!, $postedAfter: DateTime, $postedBefore: DateTime) {
    posts(first: $first, postedAfter: $postedAfter, postedBefore: $postedBefore, order: VOTES) {
      edges {
        node {
          name
          tagline
          url
          votesCount
          topics { edges { node { name } } }
        }
      }
    }
  }
`;

async function main() {
  const token = process.env.PRODUCTHUNT_TOKEN;
  if (!token) {
    console.error("PRODUCTHUNT_TOKEN env var is required");
    process.exit(1);
  }

  const count = parseInt(process.env.PH_COUNT || "10", 10);

  // Yesterday's date range (UTC)
  const now = new Date();
  const yesterdayStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - 1));
  const yesterdayEnd = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));

  const res = await fetch(API_URL, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      query: POSTS_QUERY,
      variables: {
        first: count,
        postedAfter: yesterdayStart.toISOString(),
        postedBefore: yesterdayEnd.toISOString(),
      },
    }),
  });

  if (!res.ok) {
    console.error(`API error ${res.status}: ${await res.text()}`);
    process.exit(1);
  }

  const json = await res.json();
  if (json.errors) {
    console.error(`GraphQL errors: ${json.errors.map((e) => e.message).join(", ")}`);
    process.exit(1);
  }

  const posts = json.data.posts.edges.map((e) => e.node);
  const dateStr = yesterdayStart.toISOString().split("T")[0];

  // Format for WhatsApp (plain text, emoji-based)
  let msg = `*Product Hunt Top ${posts.length} — ${dateStr}*\n\n`;

  posts.forEach((p, i) => {
    const topics = p.topics.edges.map((t) => t.node.name).slice(0, 3).join(", ");
    msg += `*${i + 1}. ${p.name}* (${p.votesCount} upvotes)\n`;
    msg += `${p.tagline}\n`;
    if (topics) msg += `_${topics}_\n`;
    msg += `${p.url}\n\n`;
  });

  msg += `— _via BlueBlood_`;

  console.log(msg);
}

main();

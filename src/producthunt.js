// Product Hunt GraphQL API client
// Fetches today's top products via the v2 GraphQL API

const API_URL = "https://api.producthunt.com/v2/api/graphql";

const POSTS_QUERY = `
  query GetTopPosts($first: Int!, $postedAfter: DateTime, $postedBefore: DateTime) {
    posts(
      first: $first
      postedAfter: $postedAfter
      postedBefore: $postedBefore
      order: VOTES
    ) {
      edges {
        node {
          id
          name
          tagline
          description
          url
          votesCount
          commentsCount
          createdAt
          featuredAt
          website
          slug
          topics {
            edges {
              node {
                name
                slug
              }
            }
          }
          thumbnail {
            url
          }
        }
      }
    }
  }
`;

export async function fetchTopProducts(token, count = 10) {
  if (!token) {
    throw new Error(
      "PRODUCTHUNT_TOKEN is required. Get one at https://www.producthunt.com/v2/oauth/applications"
    );
  }

  // Today's date range (UTC)
  const now = new Date();
  const todayStart = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  );
  const tomorrowStart = new Date(todayStart);
  tomorrowStart.setUTCDate(tomorrowStart.getUTCDate() + 1);

  const variables = {
    first: count,
    postedAfter: todayStart.toISOString(),
    postedBefore: tomorrowStart.toISOString(),
  };

  const res = await fetch(API_URL, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ query: POSTS_QUERY, variables }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Product Hunt API error ${res.status}: ${text}`);
  }

  const json = await res.json();

  if (json.errors) {
    throw new Error(
      `GraphQL errors: ${json.errors.map((e) => e.message).join(", ")}`
    );
  }

  const posts = json.data.posts.edges.map((edge) => {
    const node = edge.node;
    return {
      id: node.id,
      name: node.name,
      tagline: node.tagline,
      description: node.description,
      url: node.url,
      website: node.website,
      slug: node.slug,
      votes: node.votesCount,
      comments: node.commentsCount,
      createdAt: node.createdAt,
      featuredAt: node.featuredAt,
      topics: node.topics.edges.map((t) => t.node.name),
      thumbnail: node.thumbnail?.url || null,
    };
  });

  // Already ordered by votes from the API
  return posts;
}

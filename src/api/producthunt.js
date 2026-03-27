// Product Hunt GraphQL API client v2 — enhanced with pagination, makers, topics
import { rateLimiter } from './rateLimiter.js';

const API_URL = 'https://api.producthunt.com/v2/api/graphql';

const POST_FIELDS = `
  id
  name
  slug
  tagline
  description
  url
  website
  votesCount
  commentsCount
  reviewsRating
  createdAt
  featuredAt
  thumbnail { url }
  topics {
    edges {
      node { id name slug }
    }
  }
  makers {
    id
    name
    username
    headline
    profileImage
    websiteUrl
    twitterUsername
    isFollowing
    isMaker
    url
  }
`;

const POSTS_QUERY = `
  query GetPosts($first: Int!, $after: String, $postedAfter: DateTime, $postedBefore: DateTime, $order: PostsOrder) {
    posts(
      first: $first
      after: $after
      postedAfter: $postedAfter
      postedBefore: $postedBefore
      order: $order
    ) {
      pageInfo {
        hasNextPage
        endCursor
      }
      edges {
        node {
          ${POST_FIELDS}
        }
      }
    }
  }
`;

const TOPICS_QUERY = `
  query GetTopics($first: Int!, $after: String) {
    topics(order: FOLLOWERS_COUNT, first: $first, after: $after) {
      pageInfo { hasNextPage endCursor }
      edges {
        node {
          id
          name
          slug
          description
          followersCount
          postsCount
        }
      }
    }
  }
`;

const POST_BY_SLUG_QUERY = `
  query GetPostBySlug($slug: String!) {
    post(slug: $slug) {
      ${POST_FIELDS}
    }
  }
`;

const POST_BY_ID_QUERY = `
  query GetPostById($id: ID!) {
    post(id: $id) {
      ${POST_FIELDS}
    }
  }
`;

const USER_POSTS_QUERY = `
  query GetUserPosts($username: String!) {
    user(username: $username) {
      id
      name
      username
      headline
      profileImage
      websiteUrl
      twitterUsername
      madePosts {
        edges {
          node {
            ${POST_FIELDS}
          }
        }
      }
    }
  }
`;

function getToken() {
  const token = process.env.PRODUCTHUNT_TOKEN;
  if (!token) {
    throw new Error('PRODUCTHUNT_TOKEN is required. Get one at https://www.producthunt.com/v2/oauth/applications');
  }
  return token;
}

async function graphql(query, variables = {}, token = null) {
  const authToken = token || getToken();

  await rateLimiter.waitForTokens(40);

  const res = await fetch(API_URL, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      Authorization: `Bearer ${authToken}`,
    },
    body: JSON.stringify({ query, variables }),
  });

  rateLimiter.updateFromHeaders(res.headers);

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Product Hunt API error ${res.status}: ${text}`);
  }

  const json = await res.json();

  if (json.errors) {
    throw new Error(`GraphQL errors: ${json.errors.map((e) => e.message).join(', ')}`);
  }

  return json.data;
}

function normalizePost(node) {
  return {
    id: node.id,
    name: node.name,
    slug: node.slug,
    tagline: node.tagline,
    description: node.description,
    url: node.url,
    website: node.website,
    votes: node.votesCount,
    votes_count: node.votesCount,
    comments: node.commentsCount,
    comments_count: node.commentsCount,
    reviews_rating: node.reviewsRating || null,
    created_at: node.createdAt,
    featured_at: node.featuredAt,
    thumbnail_url: node.thumbnail?.url || null,
    topics: (node.topics?.edges || []).map((e) => ({
      id: e.node.id,
      name: e.node.name,
      slug: e.node.slug,
    })),
    makers: (node.makers || []).map((m) => ({
      id: m.id,
      name: m.name,
      username: m.username,
      headline: m.headline,
      profile_image: m.profileImage,
      website_url: m.websiteUrl,
      twitter_username: m.twitterUsername,
      is_maker: m.isMaker ? 1 : 0,
    })),
    raw_json: JSON.stringify(node),
  };
}

// Fetch a single page of posts
export async function fetchPostsPage({ postedAfter, postedBefore, after = null, first = 20, order = 'RANKING', token = null }) {
  const data = await graphql(POSTS_QUERY, { first, after, postedAfter, postedBefore, order }, token);
  const { edges, pageInfo } = data.posts;
  return {
    posts: edges.map((e) => normalizePost(e.node)),
    hasNextPage: pageInfo.hasNextPage,
    endCursor: pageInfo.endCursor,
  };
}

// Fetch all posts for a date range (handles pagination)
export async function fetchAllPostsForDateRange({ postedAfter, postedBefore, order = 'RANKING', token = null, onPage = null }) {
  const all = [];
  let cursor = null;
  let page = 0;

  do {
    if (rateLimiter.shouldBackOff(100)) {
      console.log('Rate limit low, pausing 10s...');
      await new Promise((r) => setTimeout(r, 10000));
    }

    const result = await fetchPostsPage({ postedAfter, postedBefore, after: cursor, order, token });
    all.push(...result.posts);
    cursor = result.endCursor;
    page++;

    if (onPage) onPage({ posts: result.posts, page, total: all.length });

    if (!result.hasNextPage) break;
  } while (cursor);

  return all;
}

// Fetch today's top products (compatibility with existing code)
export async function fetchTopProducts(token, count = 10) {
  const now = new Date();
  const todayStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const tomorrowStart = new Date(todayStart);
  tomorrowStart.setUTCDate(tomorrowStart.getUTCDate() + 1);

  const result = await fetchPostsPage({
    postedAfter: todayStart.toISOString(),
    postedBefore: tomorrowStart.toISOString(),
    first: Math.min(count, 20),
    order: 'VOTES',
    token,
  });

  return result.posts.map((p) => ({
    ...p,
    votes: p.votes_count,
    topics: p.topics.map((t) => t.name),
  }));
}

// Fetch post by slug
export async function fetchPostBySlug(slug, token = null) {
  const data = await graphql(POST_BY_SLUG_QUERY, { slug }, token);
  return data.post ? normalizePost(data.post) : null;
}

// Fetch post by ID
export async function fetchPostById(id, token = null) {
  const data = await graphql(POST_BY_ID_QUERY, { id }, token);
  return data.post ? normalizePost(data.post) : null;
}

// Fetch vote count for a single post (light query)
export async function fetchPostVotes(id, token = null) {
  const data = await graphql(`
    query GetVotes($id: ID!) {
      post(id: $id) { id votesCount }
    }
  `, { id }, token);
  return data.post?.votesCount ?? null;
}

// Fetch all topics
export async function fetchAllTopics(token = null) {
  const all = [];
  let cursor = null;

  do {
    const data = await graphql(TOPICS_QUERY, { first: 50, after: cursor }, token);
    const { edges, pageInfo } = data.topics;
    all.push(...edges.map((e) => ({
      id: e.node.id,
      name: e.node.name,
      slug: e.node.slug,
      description: e.node.description,
      followers_count: e.node.followersCount,
      posts_count: e.node.postsCount,
    })));
    cursor = pageInfo.hasNextPage ? pageInfo.endCursor : null;
  } while (cursor);

  return all;
}

// Fetch posts made by a user
export async function fetchUserPosts(username, token = null) {
  const data = await graphql(USER_POSTS_QUERY, { username }, token);
  if (!data.user) return null;
  const { madePosts, ...user } = data.user;
  return {
    user: {
      id: user.id,
      name: user.name,
      username: user.username,
      headline: user.headline,
      profile_image: user.profileImage,
      website_url: user.websiteUrl,
      twitter_username: user.twitterUsername,
    },
    posts: (madePosts?.edges || []).map((e) => normalizePost(e.node)),
  };
}

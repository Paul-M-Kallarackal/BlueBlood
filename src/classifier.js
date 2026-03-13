// Auto-classifier — scores PH products against user's workspace context
// Uses keyword matching + topic overlap + tech stack alignment

export function classifyProducts(products, context) {
  const techSet = new Set(context.techStack.map((t) => t.toLowerCase()));
  const interestSet = new Set(context.interests.map((i) => i.toLowerCase()));
  const repoNames = new Set(
    context.repos.map((r) => r.name.toLowerCase())
  );

  return products.map((product) => {
    let score = 0;
    const reasons = [];

    const productText = [
      product.name,
      product.tagline,
      product.description || "",
      ...product.topics,
    ]
      .join(" ")
      .toLowerCase();

    // 1. Tech stack match — strongest signal
    for (const tech of techSet) {
      if (tech.length > 2 && productText.includes(tech)) {
        score += 3;
        reasons.push(`uses ${tech}`);
      }
    }

    // 2. Interest keyword match
    for (const interest of interestSet) {
      if (interest.length > 3 && productText.includes(interest)) {
        score += 2;
        reasons.push(`matches interest: ${interest}`);
      }
    }

    // 3. Topic categories we care about
    const devTopics = [
      "developer tools",
      "productivity",
      "artificial intelligence",
      "open source",
      "saas",
      "api",
      "design tools",
      "no-code",
      "automation",
      "chrome extensions",
      "github",
      "tech",
      "web app",
      "marketing",
    ];
    for (const topic of product.topics) {
      if (devTopics.some((dt) => topic.toLowerCase().includes(dt))) {
        score += 1;
        reasons.push(`relevant topic: ${topic}`);
      }
    }

    // 4. High vote count bonus
    if (product.votes > 200) {
      score += 2;
      reasons.push("high traction (200+ votes)");
    } else if (product.votes > 100) {
      score += 1;
      reasons.push("good traction (100+ votes)");
    }

    // Classify relevance tier
    let relevance;
    if (score >= 6) relevance = "high";
    else if (score >= 3) relevance = "medium";
    else relevance = "low";

    // Deduplicate reasons
    const uniqueReasons = [...new Set(reasons)].slice(0, 5);

    return {
      ...product,
      relevanceScore: score,
      relevance,
      reasons: uniqueReasons,
    };
  });
}

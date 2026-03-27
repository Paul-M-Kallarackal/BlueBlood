// Token bucket rate limiter for Product Hunt API
// PH allows 6,250 complexity points per 15 min rolling window

export class RateLimiter {
  constructor({ capacity = 6250, windowMs = 15 * 60 * 1000 } = {}) {
    this.capacity = capacity;
    this.windowMs = windowMs;
    this.tokens = capacity;
    this.lastRefill = Date.now();
    this.remaining = capacity; // updated from response headers
  }

  // Refill tokens proportionally based on elapsed time
  _refill() {
    const now = Date.now();
    const elapsed = now - this.lastRefill;
    if (elapsed >= this.windowMs) {
      this.tokens = this.capacity;
      this.lastRefill = now;
    } else {
      const refillAmount = Math.floor((elapsed / this.windowMs) * this.capacity);
      this.tokens = Math.min(this.capacity, this.tokens + refillAmount);
      if (refillAmount > 0) this.lastRefill = now;
    }
  }

  // Update from API response headers
  updateFromHeaders(headers) {
    const remaining = headers.get?.('x-rate-limit-remaining') || headers['x-rate-limit-remaining'];
    const reset = headers.get?.('x-rate-limit-reset') || headers['x-rate-limit-reset'];

    if (remaining !== null && remaining !== undefined) {
      this.remaining = parseInt(remaining, 10);
      this.tokens = this.remaining;
    }

    if (reset) {
      const resetTime = parseInt(reset, 10) * 1000;
      this.lastRefill = Date.now();
      this.windowMs = Math.max(0, resetTime - Date.now()) || this.windowMs;
    }
  }

  // Check if we have enough tokens; optionally consume them
  canConsume(cost = 40) {
    this._refill();
    return this.tokens >= cost;
  }

  consume(cost = 40) {
    this._refill();
    if (this.tokens < cost) return false;
    this.tokens -= cost;
    return true;
  }

  // Wait until we have enough tokens
  async waitForTokens(cost = 40) {
    while (!this.canConsume(cost)) {
      const wait = Math.ceil((cost - this.tokens) / this.capacity * this.windowMs);
      const delay = Math.min(wait, 5000); // wait at most 5s at a time
      await new Promise((r) => setTimeout(r, delay));
      this._refill();
    }
    this.consume(cost);
  }

  // Should we back off? (remaining from headers < threshold)
  shouldBackOff(threshold = 100) {
    return this.remaining < threshold;
  }

  get status() {
    this._refill();
    return {
      tokens: this.tokens,
      capacity: this.capacity,
      remaining: this.remaining,
    };
  }
}

// Shared singleton
export const rateLimiter = new RateLimiter();

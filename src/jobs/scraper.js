// Historical bulk scraper — fetches all PH posts from 2013 to today
// Resumable via scraper_state table

import { getDb } from '../db/db.js';
import { fetchAllPostsForDateRange } from '../api/producthunt.js';
import { upsertPost } from './shared.js';

const PH_LAUNCH_DATE = '2013-11-01';

function dateStr(d) {
  return d.toISOString().split('T')[0];
}

function addDays(dateStr, n) {
  const d = new Date(dateStr + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return dateStr.replace(/.*/, d.toISOString().split('T')[0]);
}

function daysBetween(a, b) {
  const da = new Date(a + 'T00:00:00Z');
  const db2 = new Date(b + 'T00:00:00Z');
  return Math.floor((db2 - da) / 86400000);
}

export async function startScraper({ token, onProgress = null } = {}) {
  const db = getDb();
  const authToken = token || process.env.PRODUCTHUNT_TOKEN;
  if (!authToken) throw new Error('PRODUCTHUNT_TOKEN required');

  // Get resume point
  const stateRow = db.prepare("SELECT value FROM scraper_state WHERE key = 'last_scraped_date'").get();
  const startDate = stateRow ? addDays(stateRow.value, 1) : PH_LAUNCH_DATE;
  const today = dateStr(new Date());

  if (startDate > today) {
    console.log('Historical scrape already complete up to today.');
    return { done: true, startDate, today };
  }

  const totalDays = daysBetween(startDate, today);
  let processed = 0;

  console.log(`Starting historical scrape from ${startDate} to ${today} (${totalDays} days)`);

  const upsertState = db.prepare("INSERT OR REPLACE INTO scraper_state (key, value) VALUES ('last_scraped_date', ?)");

  let currentDate = startDate;
  while (currentDate <= today) {
    const nextDate = addDays(currentDate, 1);
    const postedAfter = currentDate + 'T00:00:00Z';
    const postedBefore = nextDate + 'T00:00:00Z';

    try {
      const posts = await fetchAllPostsForDateRange({
        postedAfter,
        postedBefore,
        order: 'RANKING',
        token: authToken,
      });

      const insertMany = db.transaction((posts) => {
        for (const post of posts) {
          upsertPost(db, post);
        }
      });
      insertMany(posts);

      upsertState.run(currentDate);
      processed++;

      const pct = ((processed / totalDays) * 100).toFixed(1);
      const remaining = totalDays - processed;
      const msg = `[${pct}%] ${currentDate}: ${posts.length} posts (${remaining} days left)`;
      console.log(msg);
      if (onProgress) onProgress({ date: currentDate, posts: posts.length, processed, totalDays, pct });

    } catch (err) {
      console.error(`Error scraping ${currentDate}:`, err.message);
      // Continue on error, will retry next time
    }

    currentDate = nextDate;
  }

  console.log(`Historical scrape complete. Processed ${processed} days.`);
  return { done: true, processed, totalDays };
}

export function getScraperStatus() {
  const db = getDb();
  const stateRow = db.prepare("SELECT value FROM scraper_state WHERE key = 'last_scraped_date'").get();
  const postCount = db.prepare('SELECT COUNT(*) as count FROM posts').get();
  const today = dateStr(new Date());
  const lastDate = stateRow?.value || null;
  const isComplete = lastDate >= today;

  return {
    lastScrapedDate: lastDate,
    isComplete,
    totalPosts: postCount.count,
    today,
    startDate: PH_LAUNCH_DATE,
    daysRemaining: lastDate ? daysBetween(lastDate, today) : daysBetween(PH_LAUNCH_DATE, today),
  };
}

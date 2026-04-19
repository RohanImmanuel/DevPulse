import { Db } from "mongodb";
import { activities, developers } from "../db";

// Returns rolling 7-day commit velocity for a developer using $setWindowFields.
export async function getRollingVelocity(db: Db, developerId: string, days = 90) {
  const since = new Date();
  since.setDate(since.getDate() - days);

  return activities(db)
    .aggregate([
      {
        $match: {
          "metadata.developer_id": developerId,
          "metadata.event_type": "commit",
          timestamp: { $gte: since },
        },
      },
      // Truncate to day granularity
      {
        $addFields: {
          day: {
            $dateTrunc: { date: "$timestamp", unit: "day" },
          },
        },
      },
      // Count commits per day
      {
        $group: {
          _id: "$day",
          daily_commits: { $sum: 1 },
          additions: { $sum: { $ifNull: ["$payload.additions", 0] } },
          deletions: { $sum: { $ifNull: ["$payload.deletions", 0] } },
        },
      },
      { $sort: { _id: 1 } },
      // Rolling 7-day window sum
      {
        $setWindowFields: {
          sortBy: { _id: 1 },
          output: {
            rolling_7d_commits: {
              $sum: "$daily_commits",
              window: { range: [-6, 0], unit: "day" },
            },
            rolling_7d_additions: {
              $sum: "$additions",
              window: { range: [-6, 0], unit: "day" },
            },
          },
        },
      },
      {
        $project: {
          _id: 0,
          date: "$_id",
          daily_commits: 1,
          additions: 1,
          deletions: 1,
          rolling_7d_commits: 1,
          rolling_7d_additions: 1,
        },
      },
    ])
    .toArray();
}

// Computes current and longest consecutive-day activity streak for a developer.
export async function getStreak(db: Db, developerId: string) {
  const exists = await developers(db).countDocuments({ developer_id: developerId }, { limit: 1 });
  if (!exists) return null;

  const activeDays = await activities(db)
    .aggregate([
      { $match: { "metadata.developer_id": developerId } },
      {
        $group: {
          _id: { $dateTrunc: { date: "$timestamp", unit: "day" } },
        },
      },
      { $sort: { _id: 1 } },
      { $project: { _id: 0, date: "$_id" } },
    ])
    .toArray();

  if (activeDays.length === 0) {
    return { current_streak: 0, longest_streak: 0, last_active: null };
  }

  const dates = activeDays.map((d) => d.date as Date);
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  let currentStreak = 0;
  let longestStreak = 0;
  let streak = 1;

  for (let i = dates.length - 1; i > 0; i--) {
    const diff = (dates[i].getTime() - dates[i - 1].getTime()) / 86_400_000;
    if (diff === 1) {
      streak++;
    } else {
      longestStreak = Math.max(longestStreak, streak);
      streak = 1;
    }
  }
  longestStreak = Math.max(longestStreak, streak);

  // Current streak: check if the most recent active day is today or yesterday
  const lastDate = dates[dates.length - 1];
  const daysSinceLast = Math.floor((today.getTime() - lastDate.getTime()) / 86_400_000);
  if (daysSinceLast <= 1) {
    currentStreak = 1;
    for (let i = dates.length - 1; i > 0; i--) {
      const diff = (dates[i].getTime() - dates[i - 1].getTime()) / 86_400_000;
      if (diff === 1) currentStreak++;
      else break;
    }
  }

  return {
    current_streak: currentStreak,
    longest_streak: longestStreak,
    last_active: lastDate,
    total_active_days: dates.length,
  };
}

// Returns per-language and per-repo breakdown of contributions using $facet.
export async function getDeveloperStats(db: Db, developerId: string) {
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

  // Run both queries in parallel
  const [developer, breakdownResult] = await Promise.all([
    developers(db)
      .findOne({ developer_id: developerId }, { projection: { recent_stats: 1, display_name: 1, primary_languages: 1, location: 1, bio: 1 } }),
    activities(db)
      .aggregate([
        { $match: { "metadata.developer_id": developerId, timestamp: { $gte: thirtyDaysAgo } } },
        {
          $facet: {
            by_language: [
              { $group: { _id: "$metadata.language", count: { $sum: 1 } } },
              { $sort: { count: -1 } },
              { $limit: 10 },
            ],
            by_repo: [
              { $group: { _id: "$metadata.repo", count: { $sum: 1 } } },
              { $sort: { count: -1 } },
              { $limit: 10 },
            ],
            by_event_type: [
              { $group: { _id: "$metadata.event_type", count: { $sum: 1 } } },
              { $sort: { count: -1 } },
            ],
          },
        },
      ])
      .toArray(),
  ]);

  if (!developer) return null;

  const [breakdown] = breakdownResult;

  return {
    developer: {
      display_name: developer.display_name,
      bio: developer.bio,
      location: developer.location,
      primary_languages: developer.primary_languages,
    },
    recent_stats: developer.recent_stats,
    breakdown,
  };
}

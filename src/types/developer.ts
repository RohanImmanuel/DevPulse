import { ObjectId } from "mongodb";

/**
 * Pre-aggregated stats embedded in the developer document.
 *
 * Subset pattern: we embed a 30-day summary so the /stats endpoint is a
 * single document read with no aggregation. Full history lives in the
 * time-series `activities` collection and is queried on demand for deeper
 * analytics (velocity, streaks).
 */
export interface DeveloperStats {
  window_days: number; // always 30
  commits: number;
  prs_opened: number;
  prs_merged: number;
  issues_opened: number;
  reviews: number;
  additions: number;
  deletions: number;
  top_repos: string[];
  top_languages: string[];
  updated_at: Date;
}

export interface Developer {
  _id?: ObjectId;
  developer_id: string; // e.g. "dev_alice"
  github_username: string;
  display_name: string;
  avatar_url: string;
  bio: string;
  location: string;
  primary_languages: string[];
  // subset pattern: 30-day snapshot, refreshed on each ingest
  recent_stats: DeveloperStats;
  joined_at: Date;
  __v: number;
}

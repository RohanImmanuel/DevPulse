import { ObjectId } from "mongodb";

export type EventType =
  | "commit"
  | "pr_open"
  | "pr_merge"
  | "pr_close"
  | "issue_open"
  | "issue_close"
  | "review";

// Discriminated union for event-specific payload
interface CommitPayload {
  event_type: "commit";
  message: string;
  additions: number;
  deletions: number;
  files_changed: number;
  branch: string;
}

interface PrOpenPayload {
  event_type: "pr_open";
  title: string;
  body: string;
  additions: number;
  deletions: number;
  base_branch: string;
}

interface PrMergePayload {
  event_type: "pr_merge";
  title: string;
  pr_number: number;
  commits: number;
}

interface PrClosePayload {
  event_type: "pr_close";
  title: string;
  pr_number: number;
}

interface IssueOpenPayload {
  event_type: "issue_open";
  title: string;
  body: string;
  labels: string[];
}

interface IssueClosePayload {
  event_type: "issue_close";
  title: string;
  issue_number: number;
  resolution: "completed" | "not_planned" | "duplicate";
}

interface ReviewPayload {
  event_type: "review";
  pr_number: number;
  state: "approved" | "changes_requested" | "commented";
  comments: number;
}

export type ActivityPayload =
  | CommitPayload
  | PrOpenPayload
  | PrMergePayload
  | PrClosePayload
  | IssueOpenPayload
  | IssueClosePayload
  | ReviewPayload;

// Time-series document. timeField: timestamp, metaField: metadata.
export interface Activity {
  _id?: ObjectId;
  timestamp: Date;
  metadata: {
    developer_id: string;
    repo: string;
    event_type: EventType;
    language: string;
  };
  payload: ActivityPayload;
}

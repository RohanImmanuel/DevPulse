import { ObjectId } from "mongodb";
import type { EventType } from "./activity";

// Search mirror for activities. Holds text and vector indexes that time-series collections don't support.
export interface ActivitySearch {
  _id?: ObjectId;
  activity_ref: ObjectId;
  timestamp: Date;
  developer_id: string;
  repo: string;
  event_type: EventType;
  description: string;
  description_embedding?: number[];
}

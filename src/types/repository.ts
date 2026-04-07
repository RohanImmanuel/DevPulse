import { ObjectId } from "mongodb";

export interface Repository {
  _id?: ObjectId;
  repo: string; // "org/name"
  description: string;
  primary_language: string;
  languages: string[];
  stars: number;
  forks: number;
  topics: string[];
  is_archived: boolean;
  created_at: Date;
  updated_at: Date;
}

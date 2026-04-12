import { MongoClient, Db, Collection } from "mongodb";
import type { Activity } from "./types/activity";
import type { ActivitySearch } from "./types/activity_search";
import type { Developer } from "./types/developer";
import type { Repository } from "./types/repository";

const uri = process.env.MONGODB_URI ?? "mongodb://localhost:27017/devpulse?replicaSet=rs0";
const DB_NAME = "devpulse";

let client: MongoClient | null = null;
let db: Db | null = null;

export async function connect(): Promise<Db> {
  if (db) return db;

  client = new MongoClient(uri, {
    serverSelectionTimeoutMS: 10_000,
    connectTimeoutMS: 10_000,
  });

  await client.connect();
  db = client.db(DB_NAME);
  return db;
}

export function getClient(): MongoClient {
  if (!client) throw new Error("MongoDB client not initialised; call connect() first");
  return client;
}

export async function disconnect(): Promise<void> {
  if (client) {
    await client.close();
    client = null;
    db = null;
  }
}

// Typed collection helpers

export function activities(database: Db): Collection<Activity> {
  return database.collection<Activity>("activities");
}

export function developers(database: Db): Collection<Developer> {
  return database.collection<Developer>("developers");
}

export function repositories(database: Db): Collection<Repository> {
  return database.collection<Repository>("repositories");
}

export function activitySearch(database: Db): Collection<ActivitySearch> {
  return database.collection<ActivitySearch>("activity_search");
}

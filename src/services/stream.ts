import { Db, ChangeStream, ResumeToken } from "mongodb";
import { EventEmitter } from "events";

export const activityBus = new EventEmitter();
activityBus.setMaxListeners(100);

const RESUME_TOKEN_KEY = "activity_stream_resume_token";
const RESTART_DELAY_MS = 5_000;

// Watches activity_search for inserts and fans out to SSE clients via activityBus.
// Resume token is persisted so the stream survives service restarts without gaps.
// On unexpected close, the stream restarts automatically after RESTART_DELAY_MS.
export async function startChangeStream(db: Db): Promise<ChangeStream> {
  return open(db);
}

async function open(db: Db): Promise<ChangeStream> {
  const meta = await db
    .collection("_meta")
    .findOne<{ value: ResumeToken }>({ key: RESUME_TOKEN_KEY });

  const streamOptions = meta?.value ? { resumeAfter: meta.value } : {};

  const stream = db.collection("activity_search").watch(
    [{ $match: { operationType: "insert" } }],
    { ...streamOptions, fullDocument: "whenAvailable" }
  );

  stream.on("change", (event) => {
    if (event.operationType !== "insert") return;

    // Fire-and-forget token persistence
    db.collection("_meta")
      .updateOne(
        { key: RESUME_TOKEN_KEY },
        { $set: { key: RESUME_TOKEN_KEY, value: event._id } },
        { upsert: true }
      )
      .catch((err: Error) => console.error("Failed to persist resume token:", err.message));

    const doc = { ...event.fullDocument };
    delete doc?.description_embedding;

    activityBus.emit("activity", doc);
  });

  stream.on("error", (err) => {
    console.error("Change stream error:", err.message);
  });

  // stream.closed is true whenever the close event fires (intentional or not),
  // so we track intent with a flag set before calling stream.close().
  let closing = false;
  const originalClose = stream.close.bind(stream);
  (stream as ChangeStream & { close: () => Promise<void> }).close = async () => {
    closing = true;
    return originalClose();
  };

  stream.on("close", () => {
    if (closing) return;
    console.warn(`Change stream closed unexpectedly - restarting in ${RESTART_DELAY_MS}ms`);
    setTimeout(() => {
      open(db).catch((err: Error) =>
        console.error("Change stream failed to restart:", err.message)
      );
    }, RESTART_DELAY_MS);
  });

  return stream;
}

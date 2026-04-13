import { pipeline, FeatureExtractionPipeline } from "@huggingface/transformers";

// Stores the promise so concurrent callers share one model load.
let extractorPromise: Promise<FeatureExtractionPipeline> | null = null;

function getExtractor(): Promise<FeatureExtractionPipeline> {
  if (!extractorPromise) {
    // all-MiniLM-L6-v2: 384-dim sentence embeddings, ~22MB, runs fully offline
    extractorPromise = pipeline("feature-extraction", "Xenova/all-MiniLM-L6-v2");
  }
  return extractorPromise;
}

// Generates a 384-dimensional embedding vector for the given text.
export async function generateEmbedding(text: string): Promise<number[]> {
  const extract = await getExtractor();
  const result = await extract(text, { pooling: "mean", normalize: true });
  return Array.from(result.data as Float32Array);
}

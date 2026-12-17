/**
 * "Transcribe this recording": sends one of the person's own recordings to the shared transcribe-audio
 * function (the one Hearing God uses: Groq Whisper, Gemini as backup). The recording itself is never
 * changed; the words come back as a separate, editable *machine transcript* that never mixes with typed words.
 *
 * The function only accepts a signed-in person's own file in this project's storage, so the recording is
 * first put (if not already there) in the private bucket at <user id>/<content id>, and a link valid for
 * one minute is what is sent.
 */
import type { CaptureSource } from "./model";

export type TranscribeDeps = {
  /** The signed-in person's id, or null when signed out. */
  userId(): Promise<string | null>;
  /** The original recording on this device. */
  getFile(id: string): Promise<Blob | null>;
  /** Puts the file in the private bucket (an existing copy with the same content id is fine). */
  upload(path: string, blob: Blob): Promise<void>;
  /** A short-lived link to the file. */
  signedUrl(path: string, seconds: number): Promise<string>;
  /** Calls transcribe-audio. */
  invoke(audioUrl: string): Promise<{ transcript?: string; provider?: string; error?: string }>;
};

export class TranscribeError extends Error {}

export async function transcribeRecording(source: CaptureSource, deps: TranscribeDeps): Promise<{ text: string; provider: string }> {
  if (!source.audioId) throw new TranscribeError("This item has no recording.");
  const uid = await deps.userId();
  if (!uid) throw new TranscribeError("Sign in (Save online) to transcribe. Your recording stays on this device until then.");
  const blob = await deps.getFile(source.audioId);
  if (!blob) throw new TranscribeError("The original recording isn't on this device, so it can't be sent.");
  const path = `${uid}/${source.audioId}`;
  await deps.upload(path, blob);
  const url = await deps.signedUrl(path, 60);
  const r = await deps.invoke(url);
  const text = (r.transcript ?? "").trim();
  if (!text) throw new TranscribeError(r.error || "No words came back. Try again, or paste a transcript.");
  return { text, provider: r.provider ?? "" };
}

/** The machine transcript as its own source, linked to the recording it came from. */
export function machineTranscriptSource(from: CaptureSource, text: string, provider: string, id: string, now = new Date()): CaptureSource {
  return {
    id, kind: "transcript", machine: true, fromSourceId: from.id, provider,
    name: `Machine transcript of ${from.name ?? "a recording"}`, text, addedAt: now.toISOString(),
  };
}

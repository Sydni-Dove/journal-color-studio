/** The online side of "Transcribe this recording" (see engines/remember/transcribe.ts). */
import type { TranscribeDeps } from "../engines/remember/transcribe";
import { getArtworkFile } from "../engines/artwork/store";
import { supabase } from "./cloud";
import { ARTWORK_BUCKET } from "./itemsSync";

export const cloudTranscriber: TranscribeDeps = {
  async userId() {
    const { data } = await supabase().auth.getSession();
    return data.session?.user.id ?? null;
  },
  getFile: getArtworkFile,
  async upload(path, blob) {
    const { error } = await supabase().storage.from(ARTWORK_BUCKET).upload(path, blob, { upsert: false, contentType: blob.type || "audio/webm" });
    // Already online (same content id = same recording): fine.
    if (error && !/exists|duplicate/i.test(error.message)) throw error;
  },
  async signedUrl(path, seconds) {
    const { data, error } = await supabase().storage.from(ARTWORK_BUCKET).createSignedUrl(path, seconds);
    if (error || !data?.signedUrl) throw error ?? new Error("Could not make a link to the recording.");
    return data.signedUrl;
  },
  async invoke(audioUrl) {
    const { data, error } = await supabase().functions.invoke("transcribe-audio", { body: { audioUrl } });
    if (!error) return (data ?? {}) as { transcript?: string; provider?: string };
    // The function's own message (e.g. "Daily transcription limit reached.") when it sent one.
    const ctx = (error as { context?: Response }).context;
    const msg = ctx && typeof ctx.json === "function" ? await ctx.json().then((j: { error?: string }) => j?.error).catch(() => undefined) : undefined;
    return { error: msg || "Transcription failed. Please try again." };
  },
};

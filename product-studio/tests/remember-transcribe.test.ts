/** "Transcribe this recording" (fictional recordings only): own file, short-lived link, machine transcript kept apart. */
import { describe, expect, it } from "vitest";
import { machineTranscriptSource, TranscribeError, transcribeRecording, type TranscribeDeps } from "../src/engines/remember/transcribe";
import { newEntry, originalText, type CaptureSource } from "../src/engines/remember/model";

const REC: CaptureSource = { id: "s1", kind: "recording", name: "Recording 1", text: "the first pay meant arrived", audioId: "a".repeat(64), audioMime: "audio/webm", addedAt: "2026-01-01T00:00:00.000Z" };

function deps(over: Partial<TranscribeDeps> = {}) {
  const calls: string[] = [];
  const d: TranscribeDeps = {
    userId: async () => "user-1",
    getFile: async () => new Blob(["x"], { type: "audio/webm" }),
    upload: async (p) => { calls.push(`upload ${p}`); },
    signedUrl: async (p, sec) => { calls.push(`sign ${p} ${sec}`); return `https://project.supabase.co/storage/v1/object/sign/product-studio-artwork/${p}?token=t`; },
    invoke: async (u) => { calls.push(`invoke ${u}`); return { transcript: " The first payment arrived nine days later. ", provider: "groq-whisper" }; },
    ...over,
  };
  return { d, calls };
}

describe("Transcribe this recording", () => {
  it("sends the person's own file through a one-minute link and returns the words", async () => {
    const { d, calls } = deps();
    const r = await transcribeRecording(REC, d);
    expect(r).toEqual({ text: "The first payment arrived nine days later.", provider: "groq-whisper" });
    expect(calls).toEqual([
      `upload user-1/${REC.audioId}`,
      `sign user-1/${REC.audioId} 60`,
      `invoke https://project.supabase.co/storage/v1/object/sign/product-studio-artwork/user-1/${REC.audioId}?token=t`,
    ]);
  });

  it("signed out: nothing is sent", async () => {
    const { d, calls } = deps({ userId: async () => null });
    await expect(transcribeRecording(REC, d)).rejects.toThrow(/Sign in/);
    expect(calls).toEqual([]);
  });

  it("the service's refusal is shown, and no transcript is made", async () => {
    const { d } = deps({ invoke: async () => ({ error: "Daily transcription limit reached." }) });
    await expect(transcribeRecording(REC, d)).rejects.toThrow("Daily transcription limit reached.");
    await expect(transcribeRecording({ ...REC, audioId: undefined }, d)).rejects.toBeInstanceOf(TranscribeError);
  });

  it("the machine transcript is its own labeled source; the recording is untouched and not counted twice", () => {
    const m = machineTranscriptSource(REC, "The first payment arrived nine days later.", "groq-whisper", "s2", new Date("2026-01-02T00:00:00Z"));
    expect(m).toMatchObject({ kind: "transcript", machine: true, fromSourceId: "s1", provider: "groq-whisper" });
    const typed: CaptureSource = { id: "s0", kind: "typed", text: "My own typed words.", addedAt: REC.addedAt };
    const e = { ...newEntry(), sources: [typed, REC, m] };
    expect(e.sources[1]).toEqual(REC);
    expect(originalText(e)).toBe("My own typed words.\n\nThe first payment arrived nine days later.");
    // Transcribed again: only the newest machine transcript counts.
    const m2 = { ...m, id: "s3", text: "Second try." };
    expect(originalText({ ...e, sources: [...e.sources, m2] })).toBe("My own typed words.\n\nSecond try.");
    // Without a machine transcript the recording's own words count.
    expect(originalText({ ...e, sources: [typed, REC] })).toBe("My own typed words.\n\nthe first pay meant arrived");
  });
});

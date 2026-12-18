# REMEMBER: transcription investigation (refinement §10)

This is a report only. Nothing was activated, deployed or changed in any live service.

## What already exists

The Hearing God journal app (repo `dove-expressions-journal-app`) already transcribes recordings. It uses two layers.

1. **Live browser transcription.** `src/components/RecordingCapture.tsx` uses the browser's own `SpeechRecognition` (`webkitSpeechRecognition`) while recording.
   - It is free and nothing leaves the device, except where the browser itself sends the speech. Chrome sends speech to Google; Safari uses Apple's on-device or server recognition.
   - The transcript is best-effort. It works in Chrome, Edge and Safari, but not in Firefox.
2. **The `transcribe-audio` Supabase Edge Function.** It is deployed and ACTIVE in project `jnlvvlkwskidloripvtp` (version 13, `verify_jwt: true`). This is the same project Product Studio and REMEMBER save to.
   - **Contract:** `POST { audioUrl }` returns `{ transcript, provider }`, or `{ error }` on failure.
   - **Providers:** it tries Groq `whisper-large-v3-turbo` first, then falls back to Google Gemini `gemini-2.5-flash`. Each uses a key already stored as a function secret (`GROQ_API_KEY`, `GEMINI_API_KEY`).
   - **How the app calls it:** the client creates a short-lived signed URL for the saved audio in storage and calls the function (`src/services/attachmentService.ts → requestTranscription`). It is also called automatically when the live transcript is missing. The original audio file is always kept.
   - A companion function, `backfill-audio-transcripts`, is also deployed.

## Can REMEMBER reuse it?

Yes. No new subscription is needed. REMEMBER already does the following:

- It records, and keeps the original audio unchanged in the device file store.
- When the user is signed in, it uploads the audio to the private `product-studio-artwork` bucket under the user's own folder (`<uid>/<sha256>`).
- It already accepts pasted transcripts.

Wiring REMEMBER in would take about 40 lines of client code and no change to the database or function:

1. Make a signed URL for the recording's file in `product-studio-artwork`, valid for 60 seconds.
2. Call `supabase.functions.invoke("transcribe-audio", { body: { audioUrl } })`.
3. Put the returned text into the entry as a new capture source marked "transcript (machine)". The person can then correct it.
4. Never replace the audio.

## Supported audio formats

The function names the file by its MIME type: webm, m4a/mp4, mp3, wav, ogg and aac. Whisper on Groq accepts all of these.

REMEMBER's recorder makes `audio/webm` in Chrome and Edge, and `audio/mp4` in Safari. Both work.

Size limits:

- Groq: about 25 MB per file on the free tier. At typical voice bitrates that is roughly 25–50 minutes; longer recordings would need splitting.
- Gemini (inline audio): about 20 MB per request.

## Estimated cost

These are approximate figures from published pricing as I know it. Please check them on each provider's pricing page before relying on them.

- **Groq Whisper large-v3-turbo:** about $0.04 per hour of audio. A free tier with rate limits exists. At roughly 10 memorial recordings of 10 minutes each per month, that is pennies, or free.
- **Gemini 2.5 Flash** (fallback only): audio input is roughly $1 per million audio tokens, at about 32 tokens per second. That is about $0.10–0.15 per hour of audio.
- **The browser layer:** free.

Both keys are already configured, and these are the services Hearing God already uses. No new account or plan upgrade is involved. Using them from REMEMBER would add a little usage on those existing keys, so it still waits for your yes.

## Privacy considerations

- **Who sees the audio:** it goes to Groq (and to Google if the fallback runs) for transcription. Groq's API terms say API data is not used for training. Google's paid Gemini API terms say the same; the free tier may use data to improve products. Check which tier the `GEMINI_API_KEY` is on.
- **Storage:** the audio stays in a private bucket. The function only receives a short-lived signed URL.
- **The function's checks (corrected 2026-12-17).** This report first said the function accepted the public anon key. That was wrong: reading the deployed source showed that version 13 already called `auth.getUser()`, so it refused anyone not signed in. It also capped each person at 60 requests a day and 100 MB per file, and only fetched URLs on this project's storage host. Its remaining gap: any file in this project's storage could be sent, including another person's recording in Hearing God's **public** `entry-attachments` bucket.
- **Machine transcripts:** each one should be marked as a machine transcript and kept apart from the person's own typed words. REMEMBER already keeps sources apart.

## Recommendation

1. **Reuse the existing `transcribe-audio` function. Do not add a service.** Keep the browser's live transcript as the first layer; it is free. Use the function only when the person presses "Transcribe this recording".
2. **Before wiring it in, harden the function:**
   - require a signed-in user;
   - only accept this project's storage URLs.

   This changes a live Edge Function, so it waits for your approval.
3. **Keep the original audio always.** Show the transcript as an editable "machine transcript" source, never mixed into the person's typed words.

**Live check (2026-12-18):** a temporary test account, since deleted, was used for the following calls:
- A Hearing God path: transcribed correctly.
- A REMEMBER path: transcribed correctly.
- Another person's file: refused.
- A non-recording bucket: refused.
- Another site: refused.

**`GROQ_API_KEY` is not set on the function**, so every call uses the Gemini backup. This correction replaces "Both keys are already configured" above.

**Status (2026-12-17, with Sydni's approval):** version 14 of `transcribe-audio` is deployed. It is version 13 plus one rule: the recording must be the caller's own file.
- The path must be `<bucket>/<their user id>/…`.
- The bucket must be `entry-attachments` (Hearing God) or `product-studio-artwork` (REMEMBER).
- The address must be https on this project's host.
- Redirects are not followed.

Every audio link Hearing God has stored was checked (241 of them). All are in the owner's own folder, so a signed-in Hearing God user transcribing their own recording is unaffected.

The source is committed in dove-expressions-journal-app on branch `claude/laughing-rubin-rl2li6`, because the repo copy there was older and weaker than what was live.

REMEMBER's "Transcribe this recording" button is on the `claude/remember-refinement` preview.

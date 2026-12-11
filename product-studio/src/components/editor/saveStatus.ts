/**
 * SAVE STATUS, said exactly: where the work is saved and when, or why it isn't.
 *   "Saving…"                                        an edit is waiting to be written on this device
 *   "Saved on this device 2:41 pm"                   signed out: this device only
 *   "Saved on this device. Saving online…"           signed in, sending it online
 *   "Saved online 2:41 pm"                           signed in, online copy up to date
 *   "Not saved online: offline. Retrying when you're back online."
 *   "Not saved online. Kept on this device."         the online save failed (Try again offered)
 *   "Not saved. This device's storage may be full."  the local save failed
 */
import type { CloudStatus } from "../../app/useCloud";

export type LocalSave = "saved" | "saving" | "error";
export type SaveTone = "ok" | "busy" | "warn" | "error";

/** "2:41 pm" in the person's own clock. */
export function clockTime(d: Date): string {
  return d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }).replace("AM", "am").replace("PM", "pm");
}

export function describeSave({ local, cloud, localAt, cloudAt }: { local: LocalSave; cloud?: CloudStatus; localAt?: Date | null; cloudAt?: Date | null }): { text: string; tone: SaveTone; detail: string; canRetry: boolean } {
  const at = (d?: Date | null) => (d ? ` ${clockTime(d)}` : "");
  if (local === "error")
    return { text: "Not saved. This device's storage may be full.", tone: "error", detail: "Your latest changes could not be saved on this device. Free some space (delete old projects or uploaded artwork you no longer need), then make any change to save again.", canRetry: false };
  if (local === "saving") return { text: "Saving…", tone: "busy", detail: "Your latest change is being saved on this device.", canRetry: false };
  switch (cloud) {
    case "syncing":
      return { text: "Saved on this device. Saving online…", tone: "busy", detail: "Saved on this device. The online copy is being updated now.", canRetry: false };
    case "saved":
      return { text: `Saved online${at(cloudAt ?? localAt)}`, tone: "ok", detail: "Saved on this device and online. You can open it on any device where you sign in.", canRetry: false };
    case "offline":
      return { text: "Not saved online: offline. Retrying when you're back online.", tone: "warn", detail: `Your changes are saved on this device${at(localAt)}. They go online by themselves when the connection returns.`, canRetry: true };
    case "error":
      return { text: "Not saved online. Kept on this device.", tone: "warn", detail: `Your changes are saved on this device${at(localAt)}, but the online save failed. Tap to try again. It also retries with your next change.`, canRetry: true };
    default:
      return { text: `Saved on this device${at(localAt)}`, tone: "ok", detail: "Saved in this browser on this device only. Sign in on the Projects page to save online too.", canRetry: false };
  }
}

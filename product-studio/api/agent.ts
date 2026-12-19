/**
 * Vercel function: the AI agent PDF export API, PREVIEW deployments only.
 * Every /api/agent/* request is rewritten here (vercel.json). Runs only when
 *   - it is not production (VERCEL_ENV), and
 *   - AGENT_EXPORT_SUPABASE_URL + AGENT_EXPORT_SUPABASE_SECRET_KEY name the ISOLATED export project
 *     (set as branch-scoped, Sensitive Preview variables in the dedicated export Vercel project only).
 * It refuses outright if pointed at the main Hearing God / Product Studio project. Otherwise "not configured".
 */
import { waitUntil } from "@vercel/functions";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { handle, type Deps } from "../server/agent/core.js";
import { ownerAuth, supabaseStore, type Store } from "../server/agent/store.js";
const HERE = dirname(fileURLToPath(import.meta.url));
const openapi = JSON.parse(readFileSync(join(HERE, "..", "agent", "openapi.hosted.json"), "utf8")) as Record<string, unknown>;

/** The main project (Hearing God, Product Studio). Only its PUBLIC sign-in check is used, for the owner page. */
const MAIN_URL = "https://jnlvvlkwskidloripvtp.supabase.co";
const MAIN_PUBLISHABLE = "sb_publishable_lopqr1HC3kjSio_vVFN_tg_VdBoTi4R"; // public browser key, already in the app
const EXPORT_URL = process.env.AGENT_EXPORT_SUPABASE_URL ?? "";
const EXPORT_SECRET = process.env.AGENT_EXPORT_SUPABASE_SECRET_KEY ?? "";
const COLOR_ORIGIN = process.env.AGENT_COLOR_ORIGIN || "https://journal-color-studio.vercel.app";

let store: Store | null = null;

async function launch() {
  const { chromium } = await import("playwright-core");
  if (process.env.CHROMIUM_PATH) return chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  const sparticuz = (await import("@sparticuz/chromium")).default;
  return chromium.launch({ executablePath: await sparticuz.executablePath(), args: sparticuz.args, headless: true });
}

async function serve(req: Request): Promise<Response> {
  const url = new URL(req.url);
  const path = url.pathname.startsWith("/api/agent/") ? url.pathname.slice("/api/agent".length) : "/" + (url.searchParams.get("path") ?? "");
  const none = (status: number, detail: string) => Response.json({ detail }, { status, headers: { "cache-control": "no-store" } });
  if (process.env.VERCEL_ENV === "production") return none(404, "Not found");
  if (path === "/openapi.json" && req.method === "GET") return Response.json({ ...openapi, servers: [{ url: `${url.origin}/api/agent` }] });
  const isolated = !!EXPORT_URL && !!EXPORT_SECRET && new URL(EXPORT_URL).host !== new URL(MAIN_URL).host;
  if (path === "/health" && req.method === "GET") return Response.json({ ok: true, configured: isolated, env: process.env.VERCEL_ENV ?? "local", store: isolated ? new URL(EXPORT_URL!).hostname.split(".")[0] : null, sees: { url: !!EXPORT_URL, secret: !!EXPORT_SECRET }, branch: process.env.VERCEL_GIT_COMMIT_REF ?? null });
  if (EXPORT_URL && new URL(EXPORT_URL).host === new URL(MAIN_URL).host) return none(503, "Refusing to run against the main project; use the isolated export project");
  if (!isolated) return none(503, "Not configured: this preview has no isolated export storage yet");
  store ??= supabaseStore(EXPORT_URL, EXPORT_SECRET, ownerAuth(MAIN_URL, MAIN_PUBLISHABLE));
  const deps: Deps = {
    store,
    background: p => waitUntil(p),
    base: `${url.origin}/api/agent`,
    renderOptions: () => ({ productRoot: join(HERE, "..", "dist"), colorOrigin: COLOR_ORIGIN, launch }),
  };
  return handle(req, path, deps);
}

export const GET = serve;
export const POST = serve;
export const DELETE = serve;

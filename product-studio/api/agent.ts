/**
 * Vercel function: the AI agent PDF export API, PREVIEW deployments only.
 * Every /api/agent/* request is rewritten here (vercel.json). It refuses to run on production and
 * says "not configured" until the preview has its own Supabase secret key (SUPABASE_SECRET_KEY,
 * Preview environment only). Nothing here is reachable from the studio's browser code.
 */
import { waitUntil } from "@vercel/functions";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { handle, type Deps } from "../server/agent/core.js";
import { supabaseStore, type Store } from "../server/agent/store.js";
const HERE = dirname(fileURLToPath(import.meta.url));
const openapi = JSON.parse(readFileSync(join(HERE, "..", "agent", "openapi.hosted.json"), "utf8")) as Record<string, unknown>;

const SUPABASE_URL = process.env.SUPABASE_URL || "https://jnlvvlkwskidloripvtp.supabase.co";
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
  if (path === "/health" && req.method === "GET") return Response.json({ ok: true, configured: !!process.env.SUPABASE_SECRET_KEY, env: process.env.VERCEL_ENV ?? "local" });
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!secret) return none(503, "Not configured: this preview has no export storage key yet");
  store ??= supabaseStore(SUPABASE_URL, secret);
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

/**
 * Sample pictures for template previews: painted scenes (never real photographs), drawn in the browser and kept in the
 * device artwork store like any picture, so previews print exactly as real memorials would. Deterministic: the same
 * scene and size always draw the same image (and so the same artwork id).
 */
import { importArtwork } from "../../engines/artwork/store";
import type { SamplePic, SampleScene } from "../../engines/remember/samples";

const PAL: Record<SampleScene, [string, string, string, string]> = {
  graduation: ["#2c3e66", "#9db4d8", "#1b1717", "#e6a742"],
  storefront: ["#d9c7b0", "#f4ece1", "#630000", "#e6a742"],
  sunrise: ["#f2b38a", "#fde4c8", "#5b4a5e", "#fff4d6"],
  stage: ["#1b1717", "#4a2030", "#e6a742", "#f2dfd8"],
  family: ["#7fb3c8", "#d8ecf2", "#3d5a40", "#f6d6a8"],
  studio: ["#efe6da", "#faf6ef", "#8a6a4f", "#630000"],
  letter: ["#f4efe6", "#ffffff", "#5c5c5c", "#2c3e66"],
  mountain: ["#9fb7c9", "#e3edf2", "#46586b", "#ffffff"],
  flowers: ["#f2dfd8", "#fbf1ec", "#7d9a6a", "#d96248"],
  city: ["#3b4a63", "#c9a98a", "#1b1717", "#f6c46b"],
  certificate: ["#f6f0e2", "#fffdf6", "#630000", "#e6a742"],
  table: ["#a07856", "#d9bfa0", "#3b2a1e", "#f4ece1"],
};

/** A small deterministic random sequence (so a scene always draws the same). */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x9e3779b9) >>> 0) / 4294967296);
}

function draw(scene: SampleScene, w: number, h: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const x = c.getContext("2d")!;
  const [a, b, ink, hi] = PAL[scene];
  const r = rng(scene.length * 7919 + w * 31 + h);
  const sky = x.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, a);
  sky.addColorStop(1, b);
  x.fillStyle = sky;
  x.fillRect(0, 0, w, h);
  const u = Math.min(w, h);
  const hill = (y: number, amp: number, color: string) => {
    x.fillStyle = color;
    x.beginPath();
    x.moveTo(0, h);
    for (let i = 0; i <= 12; i++) x.lineTo((w * i) / 12, y + Math.sin(i * 0.9 + r() * 2) * amp);
    x.lineTo(w, h);
    x.fill();
  };
  const person = (cx: number, base: number, s: number, color: string) => {
    x.fillStyle = color;
    x.beginPath();
    x.arc(cx, base - s * 1.55, s * 0.28, 0, Math.PI * 2);
    x.fill();
    x.beginPath();
    x.moveTo(cx - s * 0.42, base);
    x.quadraticCurveTo(cx - s * 0.45, base - s * 1.25, cx, base - s * 1.25);
    x.quadraticCurveTo(cx + s * 0.45, base - s * 1.25, cx + s * 0.42, base);
    x.fill();
  };
  switch (scene) {
    case "sunrise":
    case "mountain": {
      x.fillStyle = hi;
      x.beginPath();
      x.arc(w * 0.68, h * 0.42, u * 0.12, 0, Math.PI * 2);
      x.fill();
      hill(h * 0.55, u * 0.08, scene === "mountain" ? "#6d8093" : "#c98f7a");
      hill(h * 0.7, u * 0.05, ink);
      break;
    }
    case "graduation":
    case "family": {
      hill(h * 0.78, u * 0.02, scene === "family" ? "#7d9a6a" : "#3a4a6e");
      const n = scene === "family" ? 4 : 1;
      for (let i = 0; i < n; i++) person(w * (n === 1 ? 0.5 : 0.2 + (0.6 * i) / (n - 1)), h * 0.95, u * (n === 1 ? 0.34 : 0.2 - (i % 2) * 0.05), ink);
      if (scene === "graduation") {
        x.fillStyle = ink;
        x.fillRect(w * 0.5 - u * 0.14, h * 0.95 - u * 0.66, u * 0.28, u * 0.035);
        x.fillStyle = hi;
        x.fillRect(w * 0.5 + u * 0.1, h * 0.95 - u * 0.64, u * 0.012, u * 0.12);
        for (let i = 0; i < 40; i++) { x.fillStyle = i % 2 ? hi : "#ffffff"; x.fillRect(r() * w, r() * h * 0.5, u * 0.012, u * 0.02); }
      }
      break;
    }
    case "stage": {
      for (let i = 0; i < 5; i++) {
        const g = x.createLinearGradient(w * (0.15 + i * 0.18), 0, w * (0.2 + i * 0.15), h);
        g.addColorStop(0, "rgba(230,167,66,0.55)");
        g.addColorStop(1, "rgba(230,167,66,0)");
        x.fillStyle = g;
        x.beginPath();
        x.moveTo(w * (0.15 + i * 0.18), 0);
        x.lineTo(w * (0.05 + i * 0.2), h);
        x.lineTo(w * (0.3 + i * 0.16), h);
        x.fill();
      }
      for (let i = 0; i < 9; i++) person(w * (0.06 + i * 0.11), h * 1.02, u * (0.16 + r() * 0.05), "#0e0b0b");
      break;
    }
    case "studio":
    case "table": {
      x.fillStyle = ink;
      x.fillRect(0, h * 0.62, w, h * 0.38);
      x.fillStyle = hi;
      x.fillRect(w * 0.22, h * 0.48, w * 0.42, h * 0.2);
      x.fillStyle = "#ffffff";
      x.fillRect(w * 0.25, h * 0.5, w * 0.36, h * 0.16);
      x.fillStyle = "rgba(0,0,0,0.25)";
      for (let i = 0; i < 6; i++) x.fillRect(w * 0.28, h * (0.52 + i * 0.022), w * (0.22 + r() * 0.08), h * 0.006);
      x.fillStyle = "#f4ece1";
      x.beginPath();
      x.arc(w * 0.76, h * 0.6, u * 0.07, 0, Math.PI * 2);
      x.fill();
      break;
    }
    case "letter":
    case "certificate": {
      x.fillStyle = b;
      x.fillRect(u * 0.06, u * 0.06, w - u * 0.12, h - u * 0.12);
      x.strokeStyle = hi;
      x.lineWidth = u * 0.012;
      x.strokeRect(u * 0.09, u * 0.09, w - u * 0.18, h - u * 0.18);
      x.fillStyle = ink;
      const rows = scene === "letter" ? 3 : 9;
      for (let i = 0; i < rows; i++) x.fillRect(w * 0.18, h * (0.22 + (i * 0.6) / rows), w * (i === 0 ? 0.64 : 0.4 + r() * 0.24), Math.max(4, h * 0.012));
      if (scene === "certificate") {
        x.fillStyle = "#b8312f";
        x.beginPath();
        x.arc(w * 0.74, h * 0.8, u * 0.08, 0, Math.PI * 2);
        x.fill();
      }
      break;
    }
    case "flowers": {
      hill(h * 0.82, u * 0.02, "#7d9a6a");
      for (let i = 0; i < 18; i++) {
        const cx = r() * w, cy = h * (0.45 + r() * 0.4), s = u * (0.03 + r() * 0.04);
        x.strokeStyle = "#5d7a4a";
        x.lineWidth = Math.max(2, s * 0.15);
        x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx, h); x.stroke();
        x.fillStyle = i % 3 ? hi : "#ffffff";
        for (let k = 0; k < 5; k++) { x.beginPath(); x.arc(cx + Math.cos(k * 1.256) * s, cy + Math.sin(k * 1.256) * s, s * 0.7, 0, Math.PI * 2); x.fill(); }
      }
      break;
    }
    case "city":
    case "storefront": {
      for (let i = 0; i < 14; i++) {
        const bw = w * (0.06 + r() * 0.06), bh = h * (0.25 + r() * 0.4), bx = (i / 14) * w;
        x.fillStyle = ink;
        x.fillRect(bx, h - bh, bw, bh);
        x.fillStyle = hi;
        for (let k = 0; k < 10; k++) if (r() > 0.55) x.fillRect(bx + bw * 0.2 + (k % 2) * bw * 0.35, h - bh + bh * 0.08 + Math.floor(k / 2) * bh * 0.12, bw * 0.18, bh * 0.05);
      }
      x.strokeStyle = hi;
      x.lineWidth = u * 0.015;
      x.beginPath(); x.moveTo(0, h * 0.8); x.quadraticCurveTo(w * 0.5, h * 0.62, w, h * 0.8); x.stroke();
      break;
    }
  }
  // A soft vignette, like a photograph.
  const v = x.createRadialGradient(w / 2, h / 2, u * 0.3, w / 2, h / 2, Math.max(w, h) * 0.75);
  v.addColorStop(0, "rgba(0,0,0,0)");
  v.addColorStop(1, "rgba(0,0,0,0.28)");
  x.fillStyle = v;
  x.fillRect(0, 0, w, h);
  return c;
}

const cache = new Map<string, Promise<string>>();
/** Draw a scene into the artwork store (once per session) and give its artwork id. Drawn at a third of its size. */
export function samplePhoto(p: SamplePic): Promise<string> {
  const key = `${p.scene}-${p.w}x${p.h}`;
  if (!cache.has(key)) {
    cache.set(key, (async () => {
      const c = draw(p.scene, Math.round(p.w / 3), Math.round(p.h / 3));
      const blob = await new Promise<Blob>((res) => c.toBlob((b) => res(b!), "image/png"));
      const r = await importArtwork(Object.assign(blob, { name: `sample-${key}.png` }));
      if (!r.ok) throw new Error(r.error);
      return r.asset.id;
    })());
  }
  return cache.get(key)!;
}

/**
 * Layout primitives. Each component draws one solved node type in inches.
 * They never compute geometry — positions come from the layout solvers —
 * so the editor preview and the print output are the same drawing.
 */
import { LEOPARD_ART } from "../design-library/leopardArt";
import { fontStack } from "../presets/typography/typography";
import { useId, memo, type CSSProperties } from "react";
import type { BoxNode, CheckboxNode, DotsNode, LayoutNode, LinesNode, RuleNode, TextNode } from "../types/layout";
import type { ColorToken, ColorTokens, TypographySettings } from "../types/tokens";
import { cheetahRim } from "../themes/recolorMath";
import { ptToIn } from "../engines/units/units";

export const colorVar = (t: ColorToken) => (t === "goldInk" ? "var(--c-goldInk, var(--c-lineArt))" : `var(--c-${t})`);

/** Stroke opacity: functional `line` color is scaled by the palette's lineOpacity. */
const strokeOpacity = (color: ColorToken, opacity: number) =>
  color === "line" ? `calc(var(--c-line-opacity) * ${opacity})` : String(opacity);

/** Paint goes through `style` so CSS custom properties resolve in every browser. */
const strokeStyle = (color: ColorToken, opacity = 1): CSSProperties => ({ stroke: colorVar(color), strokeOpacity: strokeOpacity(color, opacity), fill: "none" });

// ─── Vector primitives (SVG, user unit = 1 inch) ───────────────────────────
export function WritingLines({ node }: { node: LinesNode }) {
  const sw = ptToIn(node.strokePt);
  const d = node.positions
    .map((p) => (node.orientation === "horizontal" ? `M${node.from} ${p}H${node.to}` : `M${p} ${node.from}V${node.to}`))
    .join("");
  // Dashed: short dashes; dotted: round dots (zero-length dashes with round caps), both in inches.
  const dash = node.dash === "dashed" ? `${Math.max(sw * 6, 0.06)} ${Math.max(sw * 4, 0.04)}` : node.dash === "dotted" ? `0 ${Math.max(sw * 4, 0.05)}` : undefined;
  return <path d={d} style={strokeStyle(node.color, node.opacity)} strokeWidth={node.dash === "dotted" ? sw * 1.6 : sw} strokeDasharray={dash} strokeLinecap={node.dash === "dotted" ? "round" : undefined} data-node={node.id} data-dash={node.dash} />;
}
/** Graph grids are line sets drawn by the same primitive. */
export const GraphGrid = WritingLines;

export function DotGrid({ node }: { node: DotsNode }) {
  const r = ptToIn(node.dotPt) / 2;
  const dots: string[] = [];
  // One path of zero-length round-capped segments = one DOM node for thousands of dots.
  for (const y of node.ys) for (const x of node.xs) dots.push(`M${x} ${y}h0`);
  return (
    <path d={dots.join("")} style={strokeStyle(node.color, node.opacity)} strokeWidth={r * 2} strokeLinecap="round" data-node={node.id} />
  );
}

export function Box({ node }: { node: BoxNode }) {
  const { x, y, w, h } = node.rect;
  const sw = ptToIn(node.strokePt);
  return (
    <rect
      x={x}
      y={y}
      width={w}
      height={h}
      rx={node.radiusIn}
      style={{ fill: node.fill ? colorVar(node.fill) : "none", fillOpacity: node.fillOpacity, stroke: node.strokeHex ?? (node.stroke ? colorVar(node.stroke) : "none"), ...(node.strokeOpacity !== undefined ? { strokeOpacity: node.strokeOpacity } : {}) }}
      strokeWidth={sw}
      data-node={node.id}
    />
  );
}
/** Calendar cells and grid cells are boxes with semantic names. */
export const CalendarCell = Box;
export const GridCell = Box;

export function Checkbox({ node }: { node: CheckboxNode }) {
  const { x, y, w, h } = node.rect;
  const sw = ptToIn(node.strokePt);
  // Stroke is drawn inside the box so the outer edge equals the solved size.
  return <rect x={x + sw / 2} y={y + sw / 2} width={w - sw} height={h - sw} rx={node.radiusIn} style={strokeStyle(node.color)} strokeWidth={sw} data-node={node.id} />;
}

export function Divider({ node }: { node: RuleNode }) {
  const style = { ...strokeStyle(node.color, node.opacity ?? 1), ...(node.hex ? { stroke: node.hex } : {}) };
  return <line x1={node.x1} y1={node.y1} x2={node.x2} y2={node.y2} style={style} strokeWidth={ptToIn(node.strokePt)} strokeDasharray={node.dashIn?.join(" ")} data-node={node.id} />;
}

// ─── Text primitive (HTML, positioned in inches) ───────────────────────────
export function TextBlock({ node, typography }: { node: TextNode; typography: TypographySettings }) {
  const role = typography.roles[node.role];
  const align = node.align ?? role.align;
  const style: CSSProperties = {
    position: "absolute",
    left: `${node.rect.x}in`,
    top: `${node.rect.y}in`,
    width: `${node.rect.w}in`,
    height: `${node.rect.h}in`,
    display: "flex",
    flexDirection: "column",
    justifyContent: node.vAlign === "top" ? "flex-start" : node.vAlign === "bottom" ? "flex-end" : "center",
    textAlign: align,
    fontFamily: node.family ? fontStack(node.family) : role.family ? fontStack(role.family) : `var(--f-${role.group})`,
    fontSize: `${node.fit?.sizePt ?? role.sizePt}pt`,
    fontWeight: node.weight ?? role.weight,
    fontStyle: role.style,
    letterSpacing: `${node.fit?.trackingEm ?? role.trackingEm}em`,
    lineHeight: node.fit?.lineHeight ?? role.lineHeight,
    textTransform: role.transform === "small-caps" || role.transform === "none" ? "none" : role.transform,
    fontVariant: role.transform === "small-caps" ? "small-caps" : undefined,
    color: colorVar(node.color ?? role.color),
    whiteSpace: node.wrap && !node.fit ? "normal" : "nowrap",
    // Bubble lettering: white letters with a black outline drawn outside them, ready to color.
    ...(node.outline
      ? { color: "#ffffff", WebkitTextStroke: `${Math.max(1, (node.fit?.sizePt ?? role.sizePt) * 0.05) * 2}pt #000000`, paintOrder: "stroke fill" }
      : {}),
  };
  if (node.glyph === "sprig") {
    // A delicate botanical separator: a fine vine with small open leaves either side of a little flower.
    const { x, y, w, h } = node.rect;
    const leaves = [16, 30, 44].flatMap((lx, k) => [
      `M${lx} 8 q4 ${k % 2 ? 6 : -6} 9 ${k % 2 ? 5 : -5} q-4 ${k % 2 ? -1 : 1} -9 ${k % 2 ? -5 : 5}z`,
      `M${120 - lx} 8 q-4 ${k % 2 ? 6 : -6} -9 ${k % 2 ? 5 : -5} q4 ${k % 2 ? -1 : 1} 9 ${k % 2 ? -5 : 5}z`,
    ]);
    return (
      <svg className="ps-text" data-node={node.id} data-glyph="sprig" style={{ position: "absolute", left: `${x}in`, top: `${y}in`, width: `${w}in`, height: `${h}in`, overflow: "visible" }} viewBox="0 0 120 16" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
        <g fill="#ffffff" stroke="#8A8A8A" strokeWidth={0.7} strokeLinejoin="round" strokeLinecap="round">
          <path d="M8 8 C30 6 42 10 54 8 M66 8 C78 6 90 10 112 8" fill="none" />
          {leaves.map((d, i) => <path key={i} d={d} />)}
          {[0, 72, 144, 216, 288].map((a) => <ellipse key={a} cx={60} cy={4.6} rx={1.7} ry={3.2} transform={`rotate(${a} 60 8)`} />)}
          <circle cx={60} cy={8} r={1.3} />
        </g>
      </svg>
    );
  }
  if (node.glyph === "heart") {
    // An outlined heart, white inside, to color.
    const { x, y, w, h } = node.rect;
    return (
      <svg className="ps-text" data-node={node.id} data-glyph="heart" style={{ position: "absolute", left: `${x}in`, top: `${y}in`, width: `${w}in`, height: `${h}in`, overflow: "visible" }} viewBox="0 0 24 22" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
        <path d="M12 20.5C6.2 16.2 1.5 12.4 1.5 7.4 1.5 4.2 4 1.5 7.1 1.5c2 0 3.8 1 4.9 2.7 1.1-1.7 2.9-2.7 4.9-2.7 3.1 0 5.6 2.7 5.6 5.9 0 5-4.7 8.8-10.5 13.1z" fill="#ffffff" stroke="#000000" strokeWidth={1.6} strokeLinejoin="round" />
      </svg>
    );
  }
  return (
    <div className="ps-text" style={style} data-node={node.id} data-fit={node.fit ? `${node.fit.sizePt}pt×${node.fit.lines.length}` : undefined}>
      {node.fit?.failed ? (
        // Reported as a heading-fit error (export is blocked); never drawn across its borders meanwhile.
        node.fit.lines.map((l, i) => <span key={i} style={{ display: "block", overflow: "hidden", textOverflow: "ellipsis" }}>{l || "\u00a0"}</span>)
      ) : node.fit && node.fit.lines.length > 1 ? (
        // An empty line (paragraph space) keeps its height.
        node.fit.lines.map((l, i) => <span key={i} style={{ display: "block" }}>{l || "\u00a0"}</span>)
      ) : (
        node.text
      )}
    </div>
  );
}

// ─── Layer renderers ───────────────────────────────────────────────────────
const isPattern = (n: LayoutNode) => n.type === "lines" || n.type === "dots";

/** Layer 3 — functional pattern (writing lines, dots, graph). */
export const PatternLayer = memo(function PatternLayer({ nodes }: { nodes: LayoutNode[] }) {
  return (
    <>
      {nodes.filter(isPattern).map((n) =>
        n.type === "dots" ? <DotGrid key={n.id} node={n} /> : n.type === "lines" ? <WritingLines key={n.id} node={n} /> : null,
      )}
    </>
  );
});

/**
 * The leopard print inside Neutral Cheetah Luxe's cheetah circles: Sydni's own artwork, the largest circle of
 * original pixels in the "Plan with purpose" Canva export (design-library/SNAPSHOT.md). It keeps its own
 * colors, as designed. Every second cheetah shape shows it turned half a turn, so two circles never repeat.
 */
function CheetahPattern({ id, turned }: { id: string; turned?: boolean }) {
  return (
    <pattern id={id} width={1} height={1} patternUnits="objectBoundingBox" patternContentUnits="objectBoundingBox">
      <image href={LEOPARD_ART} x={0} y={0} width={1} height={1} preserveAspectRatio="xMidYMid slice" transform={turned ? "rotate(180 0.5 0.5)" : undefined} />
    </pattern>
  );
}

/*
 * The same print in the palette's colors: the print's own tones become two masks (rim-or-darker, spot), so the
 * circle is painted ground → rim → spot exactly as the cheetah banner is (recolorMath paintTonePixels), from
 * Sydni's original circle art. Grey levels: ground ≥ 0.62 luminance, rims/centres ≈ 0.12–0.42, spots ≤ 0.1.
 */
const RIM_TABLE = "1 1 1 1 1 0.6 0.1 0 0 0 0";
const SPOT_TABLE = "1 1 0.69 0.38 0.06 0 0 0 0 0 0";
const LUMA = "0.2126 0.7152 0.0722 0 0  0.2126 0.7152 0.0722 0 0  0.2126 0.7152 0.0722 0 0  0 0 0 0 1";
function CheetahPalettePattern({ id, turned, ground, rim, spot }: { id: string; turned?: boolean; ground: string; rim: string; spot: string }) {
  const art = (table: string, f: string) => (
    <>
      <filter id={f} x={0} y={0} width={1} height={1} filterUnits="objectBoundingBox" colorInterpolationFilters="sRGB">
        <feColorMatrix type="matrix" values={LUMA} />
        <feComponentTransfer><feFuncR type="table" tableValues={table} /><feFuncG type="table" tableValues={table} /><feFuncB type="table" tableValues={table} /></feComponentTransfer>
      </filter>
      <mask id={`${f}-m`} maskUnits="objectBoundingBox" maskContentUnits="objectBoundingBox" x={0} y={0} width={1} height={1}>
        <image href={LEOPARD_ART} x={0} y={0} width={1} height={1} preserveAspectRatio="xMidYMid slice" filter={`url(#${f})`} transform={turned ? "rotate(180 0.5 0.5)" : undefined} />
      </mask>
    </>
  );
  return (
    <>
      {art(RIM_TABLE, `${id}-rim`)}
      {art(SPOT_TABLE, `${id}-spot`)}
      <pattern id={id} width={1} height={1} patternUnits="objectBoundingBox" patternContentUnits="objectBoundingBox">
        <rect x={0} y={0} width={1} height={1} fill={ground} />
        <rect x={0} y={0} width={1} height={1} fill={rim} mask={`url(#${id}-rim-m)`} />
        <rect x={0} y={0} width={1} height={1} fill={spot} mask={`url(#${id}-spot-m)`} />
      </pattern>
    </>
  );
}
const HEX6 = /^#[0-9a-f]{6}$/i;
/** Ground, rim and spot of the palette cheetah: the cheetah banner's roles (pattern ground / ink, rims in the title color). */
export function cheetahTones(colors: ColorTokens) {
  const pick = (v: string | undefined, fb: string) => (v && HEX6.test(v) ? v : fb);
  const ground = pick(colors.patternGround, "#E3B98F"), spot = pick(colors.patternInk, "#120A07");
  return { ground, spot, rim: cheetahRim(ground, spot, pick(colors.primary, "#630000")) };
}

/** Layer 4 — layout structure (boxes, cells, rules, checkboxes). */
export const StructureLayer = memo(function StructureLayer({ nodes, colors }: { nodes: LayoutNode[]; colors?: ColorTokens }) {
  const patternId = `leopard-${useId().replace(/:/g, "")}`;
  const leopards = nodes.filter((n) => n.type === "circle" && n.leopard).map((n) => n.id);
  const palette = colors && nodes.some((n) => n.type === "circle" && n.leopard && n.leopardPalette) ? cheetahTones(colors) : null;
  const fillOf = (n: LayoutNode) => `url(#${patternId}${n.type === "circle" && n.leopardPalette && palette ? "-p" : ""}${leopards.indexOf(n.id) % 2 ? "-t" : ""})`;
  return (
    <>
      {leopards.length > 0 && <defs><CheetahPattern id={patternId} /><CheetahPattern id={`${patternId}-t`} turned />
        {palette && <><CheetahPalettePattern id={`${patternId}-p`} {...palette} /><CheetahPalettePattern id={`${patternId}-p-t`} turned {...palette} /></>}</defs>}
      {nodes.map((n) => {
        switch (n.type) {
          case "circle":
            return <ellipse key={n.id} cx={n.rect.x + n.rect.w / 2} cy={n.rect.y + n.rect.h / 2} rx={n.rect.w / 2} ry={n.rect.h / 2} style={{ fill: n.leopard ? fillOf(n) : n.fill ? colorVar(n.fill) : "none", ...(n.fillOpacity !== undefined ? { fillOpacity: n.fillOpacity } : {}), stroke: n.outline ? colorVar(n.stroke ?? "text") : "none" }} strokeWidth={n.outline ? ptToIn(n.strokePt ?? 0.58) : 0} data-node={n.id} />;
          case "box":
            return <Box key={n.id} node={n} />;
          case "checkbox":
            return <Checkbox key={n.id} node={n} />;
          case "rule":
            return <Divider key={n.id} node={n} />;
          default:
            return null;
        }
      })}
    </>
  );
});

/** Layer 5 — text / labels. */
export const TextLayer = memo(function TextLayer({ nodes, typography }: { nodes: LayoutNode[]; typography: TypographySettings }) {
  return <>{nodes.map((n) => (n.type === "text" ? <TextBlock key={n.id} node={n} typography={typography} /> : null))}</>;
});

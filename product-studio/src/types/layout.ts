import type { LayoutRegions } from "./composition";
import type { Rect } from "./geometry";
import type { Provenance } from "./measurement";
import type { ColorToken, TextAlign, TypographyRole } from "./tokens";

/**
 * Layout nodes are the single hand-off between the pure layout solvers and
 * every renderer (editor preview, print, validation). All coordinates are in
 * inches relative to the TRIM top-left corner. Renderers never compute
 * geometry; they only draw these nodes. This is what guarantees
 * Preview = Print.
 */

export type PrimitiveName =
  | "PageHeader"
  | "PageFooter"
  | "Section"
  | "SectionHeader"
  | "Grid"
  | "GridCell"
  | "CalendarCell"
  | "MiniCalendar"
  | "Divider"
  | "WritingLines"
  | "DotGrid"
  | "GraphGrid"
  | "ChecklistRow"
  | "Checkbox"
  | "ScheduleRow"
  | "TimeLabel"
  | "NotesArea"
  | "Sidebar"
  | "Text";

type NodeBase = {
  id: string;
  component: PrimitiveName;
  /** Bounding box used for validation + debug "component bounds". */
  rect: Rect;
  /**
   * Functional content (writing lines, checkboxes, dates, labels) must stay
   * inside the safe area. Purely structural bounds (group) are exempt.
   */
  functional: boolean;
};

export type BoxNode = NodeBase & {
  type: "box";
  stroke: ColorToken | null;
  strokePt: number;
  fill: ColorToken | null;
  fillOpacity: number;
  radiusIn: number;
  /** The outline in a color of its own (over `stroke`), and drawn lighter (0–1). */
  strokeHex?: string;
  strokeOpacity?: number;
  /** A fill in a color of its own (over `fill`): a photo mat's white, a tape strip's tint. */
  fillHex?: string;
};

/** `failed`: the heading could not fit even at the minimum — it is reported (heading-fit) and kept inside its box. */
/** trackingEm: letter spacing the fitting settled on (overrides the role's; tightened before the type shrinks). */
export type TextFit = { sizePt: number; lineHeight: number; lines: string[]; failed?: boolean; trackingEm?: number };

export type TextNode = NodeBase & {
  type: "text";
  text: string;
  role: TypographyRole;
  /** Overrides the role's alignment when set. */
  align?: TextAlign;
  vAlign: "top" | "middle" | "bottom";
  /** Single-line labels must not wrap; prompts may. */
  wrap: boolean;
  /**
   * Fitted heading (layouts/shared/components fitHeading): the size, leading and
   * explicit line breaks the layout solved so the text fits its box. Renderer,
   * ink measurement and validation all use it instead of the role's defaults.
   */
  fit?: TextFit;
  color?: ColorToken;
  /** Its own font family (otherwise its role's). */
  family?: string;
  /** Its own font weight (otherwise its role's). */
  weight?: number;
  /** Drawn as black outlines with white inside (bubble lettering to color). */
  outline?: boolean;
  /** Drawn as a shape instead of its text: an outlined heart filling its box. */
  /** Drawn as a shape instead of its text: an outlined heart, or a delicate botanical sprig (a separator). */
  glyph?: "heart" | "sprig";
  /** Italic (over the role's style): pull quotes and scripture set apart. */
  italic?: boolean;
  /** Semantic element this text is (user-positionable page titles, headings, footer). */
  semantic?: SemanticTextKey;
  /** Where a semantic element was placed, and the layout's default for it. */
  placement?: { anchor: TextAnchor; defaultAnchor: TextAnchor };
};

/**
 * Semantic text elements the user can reposition (controlled anchors plus
 * print-safe fine offsets — not free drag-and-drop).
 */
export type SemanticTextKey = "pageTitle" | "monthYear" | "weekOf" | "productTitle" | "dateLabel" | "footer" | "sectionHeading";

export type TextAnchor =
  | "header-left"
  | "header-center"
  | "header-right"
  | "above-content-left"
  | "above-content-center"
  | "above-content-right"
  | "footer-left"
  | "footer-center"
  | "footer-right";

export type ElementPosition = { anchor: TextAnchor; offsetXIn: number; offsetYIn: number };

export type LinesNode = NodeBase & {
  type: "lines";
  orientation: "horizontal" | "vertical";
  /** Absolute y (horizontal) or x (vertical) of each line. */
  positions: number[];
  /** Line extent along the other axis. */
  from: number;
  to: number;
  strokePt: number;
  color: ColorToken;
  opacity: number;
  /** Absent = solid lines. */
  dash?: "dashed" | "dotted";
};

export type DotsNode = NodeBase & {
  type: "dots";
  xs: number[];
  ys: number[];
  dotPt: number;
  color: ColorToken;
  opacity: number;
};

export type CheckboxNode = NodeBase & {
  type: "checkbox";
  strokePt: number;
  color: ColorToken;
  radiusIn: number;
};

export type RuleNode = NodeBase & {
  type: "rule";
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  strokePt: number;
  color: ColorToken;
  /** A dashed line: dash and gap lengths (inches). Absent = solid. */
  dashIn?: [number, number];
  /** A color of its own (a table style's light gray or custom color), over `color`. */
  hex?: string;
  /** Drawn lighter (a softer tint), 0–1. Absent = full strength. */
  opacity?: number;
};

/** Structural grouping — bounds only (debug + validation). */
export type GroupNode = NodeBase & {
  type: "group";
  /** Optional column / row boundaries for the debug row/column overlay. */
  columnEdges?: number[];
  rowEdges?: number[];
};

/** Decorative circle: filled, an outline ring (stroke color/width; default text, hairline), or a cheetah-print fill. */
export type CircleNode = NodeBase & { type: "circle"; fill: ColorToken | null; fillOpacity?: number; outline?: boolean; stroke?: ColorToken; strokePt?: number; leopard?: boolean };
export type LayoutNode = CircleNode | BoxNode | TextNode | LinesNode | DotsNode | CheckboxNode | RuleNode | GroupNode;

export type LayoutDiagnosticSeverity = "error" | "warning" | "info";

/** Problems detected while SOLVING (e.g. fixed modules exceed space). */
export type LayoutDiagnostic = {
  severity: LayoutDiagnosticSeverity;
  rule: string;
  componentId: string;
  message: string;
  measurement?: { actualIn: number; limitIn: number };
};

/** A named derived value surfaced in the Geometry Info view. */
export type LayoutMetric = {
  label: string;
  value: number;
  unit: "in" | "pt" | "count";
  provenance: Provenance;
};

export type PageFragment = { componentId: string; unit: "line" | "item" | "row" | "record"; from: number; to: number; count: number; part: number };

export type SolvedPage = {
  nodes: LayoutNode[];
  diagnostics: LayoutDiagnostic[];
  metrics: LayoutMetric[];
  /** Physical regions the layout declares for composition (calendar, notes, writing area…). */
  regions?: LayoutRegions;
  /** Node id of the page's title (composition anchor "title"); defaults to the first page-title semantic. */
  titleId?: string;
  /**
   * The page is its own artwork (a designed cover or divider): the project's
   * background and decorative elements are not drawn on it.
   */
  ownArtwork?: boolean;
  /**
   * This page's own surface from the design library (a cover or divider only):
   * drawn under everything, edge to edge, by the decoration renderer.
   * `ownColors`: in the art's own Journal Color Studio palette, not the product's.
   */
  surface?: { assetId: string; ownColors: boolean };
  /**
   * Pieces of sections that continue across pages, on this page: the section (its
   * source id), what was split and which units this page holds — so continuity can be
   * checked (every line, item, row and record exactly once, in order).
   */
  fragments?: PageFragment[];
  /**
   * The page's content is solved in landscape and must be rotated 90°
   * clockwise onto the portrait sheet when rendered (preview and print).
   * The reader turns the physical planner to read it.
   */
  contentRotation?: 90;
};

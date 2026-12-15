import type React from "react";

export interface NtrPreviewContext {
  theme: "light" | "dark";
  locale: "en" | "fr";
  reduceMotion: boolean;
}

export interface NtrPreviewState {
  /** Stable kebab-case identifier used for URL filtering (?state=...) and cropped PNG filenames. */
  id: string;
  /** Short human-readable title shown above the state frame. */
  label: string;
  /** Optional subtitle describing what this state exercises. */
  description?: string;
  /** Optional explicit container width (px) for testing narrow or split-pane layouts. */
  width?: number;
  /** Renders the state under the active theme, locale, and motion settings. */
  render: (ctx: NtrPreviewContext) => React.ReactNode;
}

export interface NtrPreviewSpec {
  /** Stable kebab-case slug used in URLs (?preview=<id>) and `pnpm preview:shot <id>`. */
  id: string;
  /** Human-readable component or slice title. */
  title: string;
  /** Optional sidebar grouping (e.g. "Pages", "Widgets", "Forms"). */
  category?: string;
  /** Optional short summary of what the preview covers. */
  description?: string;
  /** Ordered visual states rendered by the preview host and captured by preview:shot. */
  states: NtrPreviewState[];
}

export interface NtrPreviewModule {
  default?: NtrPreviewSpec;
  preview?: NtrPreviewSpec;
}

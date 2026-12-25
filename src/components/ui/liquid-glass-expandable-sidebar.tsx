"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent,
  type ReactNode,
  type RefObject,
} from "react";
import {
  ArrowLeftToLine,
  ArrowRightFromLine,
  ChevronDown,
  ChevronRight,
  PanelsTopLeft,
  Search,
  X,
} from "lucide-react";
import { gsap } from "gsap";
import { Flip } from "gsap/Flip";
import { useGSAP } from "@gsap/react";

/**
 * Liquid Glass Expandable Sidebar. MIT. Troy Lorents / Automate Flows.
 * Adapted for Central Business OS with cross-app search across all permitted apps,
 * integrated footer controls (theme/language/account menu), 100dvh mobile support,
 * HSL palette harmony, and Manrope typography.
 */
const navigationStyles = `
.gn-scope {
  --gn-card: hsl(var(--card));
  --gn-ink: hsl(var(--foreground));
  --gn-muted: hsl(var(--muted-foreground));
  --gn-accent: hsl(var(--primary));
  --gn-accent-ink: hsl(var(--primary-foreground));
  --gn-ring: hsl(var(--ring));
  --gn-line: rgba(15, 23, 42, 0.085);
  --gn-tint: var(--gn-card);
  --gn-edge-light: rgba(255, 255, 255, 0.96);
  --gn-shadow: rgba(15, 23, 42, 0.32);
  --gn-selection: color-mix(in srgb, var(--gn-accent) 18%, hsl(var(--card)));
  --gn-scrim: 66%;
  --gn-face-light: 8%;
  color: var(--gn-ink);
  font-family: inherit;
  min-inline-size: 0;
  max-inline-size: 100%;
  height: 100%;
}

.dark .gn-scope {
  --gn-line: rgba(255, 255, 255, 0.09);
  --gn-edge-light: rgba(255, 255, 255, 0.24);
  --gn-shadow: rgba(0, 0, 0, 0.72);
  --gn-selection: color-mix(in srgb, var(--gn-accent) 22%, hsl(var(--card)));
  --gn-scrim: 64%;
  --gn-face-light: 6%;
}

.gn-scope *, .gn-scope *::before, .gn-scope *::after { box-sizing: border-box; }
.gn-scope [hidden] { display: none !important; }
.gn-scope a { color: inherit; text-decoration: none; }
.gn-scope button, .gn-scope input { font: inherit; color: inherit; }
.gn-scope button { cursor: pointer; }
.gn-scope :focus-visible {
  outline: 2px solid var(--gn-ring);
  outline-offset: 2px;
  box-shadow: 0 0 0 2px var(--gn-card);
}
.gn-scope ::selection { background: var(--gn-accent); color: var(--gn-accent-ink); }

.gn-material {
  background:
    linear-gradient(150deg, color-mix(in srgb, var(--gn-edge-light) calc(var(--gn-face-light) * 5), transparent), transparent 46%),
    linear-gradient(color-mix(in srgb, var(--gn-card) var(--gn-scrim), transparent), color-mix(in srgb, var(--gn-card) var(--gn-scrim), transparent)),
    color-mix(in srgb, var(--gn-tint) calc(var(--gn-opacity) * 100%), transparent);
  -webkit-backdrop-filter: blur(var(--gn-blur)) saturate(var(--gn-saturation));
  backdrop-filter: blur(var(--gn-blur)) saturate(var(--gn-saturation)) var(--gn-displacement, blur(0px));
  mask-image: var(--gn-lens-mask, none);
  box-shadow:
    inset 0 0 0 1px color-mix(in srgb, var(--gn-edge-light) calc(var(--gn-edge) * 52%), transparent),
    inset 0 1px 1px color-mix(in srgb, var(--gn-edge-light) calc(var(--gn-edge) * 92%), transparent),
    inset 0 -1px 1px color-mix(in srgb, var(--gn-edge-light) calc(var(--gn-edge) * 45%), transparent),
    inset 0 8px 14px -8px color-mix(in srgb, var(--gn-edge-light) calc(var(--gn-bend) * 70%), transparent),
    inset 0 -8px 14px -8px color-mix(in srgb, var(--gn-shadow) calc(var(--gn-bend) * 28%), transparent),
    0 18px 36px -18px color-mix(in srgb, var(--gn-shadow) 55%, transparent),
    -4px -4px 16px -4px color-mix(in srgb, var(--gn-edge-light) 35%, transparent);
}

.dark .gn-material {
  box-shadow:
    inset 0 0 0 1px rgba(255, 255, 255, 0.1),
    inset 0 1px 1px rgba(255, 255, 255, 0.2),
    inset 0 -1px 1px rgba(255, 255, 255, 0.06),
    inset 0 8px 14px -8px rgba(255, 255, 255, 0.08),
    inset 0 -8px 14px -8px rgba(0, 0, 0, 0.45),
    0 20px 44px -16px rgba(0, 0, 0, 0.72),
    -2px -2px 10px -2px rgba(148, 163, 184, 0.06);
}

.gn-filter-defs { position: absolute; pointer-events: none; width: 0; height: 0; }
.gn-sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: -1px;
  padding: 0;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}

@supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {
  .gn-material { background: var(--gn-card); }
}
@media (prefers-reduced-transparency: reduce), (prefers-contrast: more), (forced-colors: active) {
  .gn-material {
    background: var(--gn-card);
    backdrop-filter: none;
    -webkit-backdrop-filter: none;
  }
}
@media (forced-colors: active) {
  .gn-material { border: 1px solid CanvasText; box-shadow: none; }
  .gn-scope :focus-visible { outline-color: Highlight; }
}

.gn-sidebar {
  --gn-sidebar-limit: max(280px, calc(100svh - var(--gn-sidebar-inset, 24px)));
  position: relative;
  inline-size: 268px;
  max-inline-size: 100%;
  block-size: var(--gn-sidebar-limit);
  min-block-size: min(460px, var(--gn-sidebar-limit));
  max-block-size: var(--gn-sidebar-limit);
  padding: 13px;
  border-radius: 26px;
  display: flex;
  flex-direction: column;
}
@media (max-width: 1023px) {
  .gn-sidebar {
    inline-size: 100%;
  }
}
@supports (height: 100dvh) {
  .gn-sidebar {
    --gn-sidebar-limit: max(280px, calc(100dvh - var(--gn-sidebar-inset, 24px)));
  }
}
.gn-sidebar-surface {
  position: absolute;
  inset: 0;
  border-radius: inherit;
  pointer-events: none;
}
.gn-sidebar > :not(.gn-sidebar-surface) { position: relative; }
.gn-sidebar[data-expanded="false"] {
  inline-size: 72px;
  padding-inline: 10px;
  border-radius: 30px;
}
.gn-sidebar :is(button, a) { touch-action: manipulation; }
.gn-sidebar-icon-btn {
  display: grid;
  place-items: center;
  background: transparent;
  border: 0;
  border-radius: 12px;
  inline-size: 36px;
  block-size: 36px;
  min-inline-size: 36px;
  min-block-size: 36px;
  padding: 0;
  flex: 0 0 36px;
  transition: background-color 180ms cubic-bezier(0.16, 1, 0.3, 1), transform 180ms cubic-bezier(0.16, 1, 0.3, 1);
}
.gn-sidebar-icon-btn:hover {
  background: color-mix(in srgb, var(--gn-ink) 7%, transparent);
}
.gn-sidebar-icon-btn:active {
  transform: scale(0.94);
}
.gn-sidebar :is(a):hover {
  background: color-mix(in srgb, var(--gn-card) 32%, transparent);
}
.dark .gn-sidebar :is(a):hover {
  background: rgba(255, 255, 255, 0.06);
}
.gn-sidebar :is(a, button, input):focus-visible {
  position: relative;
  z-index: 2;
  outline-offset: -2px;
  box-shadow: none;
}
.gn-sidebar svg { inline-size: 17px; block-size: 17px; stroke-width: 1.85; flex: none; }

.gn-sidebar-brand {
  display: flex;
  align-items: center;
  gap: 10px;
  padding-block-end: 11px;
}
.gn-sidebar-brand-link {
  display: flex;
  align-items: center;
  gap: 10px;
  min-inline-size: 0;
  flex: 1 1 auto;
  border-radius: 14px;
  padding: 2px;
  transition: opacity 180ms ease;
}
.gn-sidebar-brand-link:hover {
  background: transparent !important;
  opacity: 0.9;
}
.gn-sidebar-brand-actions {
  display: flex;
  align-items: center;
  gap: 4px;
  margin-inline-start: auto;
  flex: none;
}
.gn-sidebar[data-expanded="false"] .gn-sidebar-brand {
  flex-direction: column;
  gap: 6px;
}
.gn-sidebar[data-expanded="false"] .gn-sidebar-brand-link {
  justify-content: center;
  flex: none;
  padding: 0;
}
.gn-sidebar[data-expanded="false"] .gn-sidebar-brand-actions {
  margin: 0;
}
.gn-sidebar-mark, .gn-sidebar-avatar {
  display: grid;
  place-items: center;
  flex: none;
  inline-size: 36px;
  block-size: 36px;
  border-radius: 12px;
  background: var(--gn-selection);
  color: var(--gn-ink);
  box-shadow:
    inset 0 1px 1px color-mix(in srgb, var(--gn-edge-light) 70%, transparent),
    0 4px 10px -4px color-mix(in srgb, var(--gn-shadow) 38%, transparent);
}
.gn-sidebar-brand-copy, .gn-sidebar-label { min-inline-size: 0; }
.gn-sidebar-brand-copy strong, .gn-sidebar-label strong {
  display: block;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  font-size: 0.875rem;
  font-weight: 700;
  letter-spacing: -0.01em;
}
.gn-sidebar-brand-copy small, .gn-sidebar-account small {
  display: block;
  margin-block-start: 1px;
  color: var(--gn-muted);
  font-size: 0.6875rem;
  font-weight: 500;
  white-space: nowrap;
  text-overflow: ellipsis;
  overflow: hidden;
}

.gn-sidebar-search {
  min-inline-size: 0;
  display: flex;
  align-items: center;
  gap: 7px;
  margin-block-end: 11px;
  padding-inline: 11px 6px;
  border: 1px solid var(--gn-line);
  border-radius: 13px;
  background: var(--input-glass-bg, color-mix(in srgb, var(--gn-card) 35%, transparent));
  box-shadow: var(--neu-inset);
  transition: box-shadow 200ms cubic-bezier(0.16, 1, 0.3, 1), background-color 200ms cubic-bezier(0.16, 1, 0.3, 1);
}
.gn-sidebar-search:focus-within {
  background: var(--glass-bg-strong, var(--gn-card));
  box-shadow: var(--neu-inset-focus);
}
.gn-sidebar-search > svg {
  inline-size: 15px;
  block-size: 15px;
  color: var(--gn-muted);
}
.gn-sidebar-search input {
  inline-size: 100%;
  min-inline-size: 0;
  min-block-size: 38px;
  padding: 0 2px;
  background: transparent;
  border: 0;
  box-shadow: none;
  border-radius: 10px;
  font-size: 0.8125rem;
  font-weight: 500;
  outline: none;
}
@media (max-width: 639px) {
  .gn-sidebar-search input {
    font-size: 16px;
    min-block-size: 42px;
  }
}
.gn-sidebar-search input::placeholder { color: var(--gn-muted); opacity: 0.85; }
.gn-sidebar-search input::-webkit-search-cancel-button { display: none; }
.gn-sidebar-kbd {
  flex: none;
  display: inline-flex;
  align-items: center;
  padding: 2px 5px;
  border-radius: 6px;
  font-size: 0.625rem;
  font-weight: 700;
  color: var(--gn-muted);
  background: color-mix(in srgb, var(--gn-card) 58%, transparent);
  border: 1px solid var(--gn-line);
}
@media (max-width: 1023px) {
  .gn-sidebar-kbd { display: none; }
}
.gn-sidebar-search button {
  inline-size: 28px;
  block-size: 28px;
  min-inline-size: 28px;
  min-block-size: 28px;
  flex: 0 0 28px;
  border-radius: 8px;
}
.gn-sidebar-search button svg { inline-size: 14px; block-size: 14px; }

.gn-sidebar-body {
  --gn-list-start-fade: 0px;
  --gn-list-end-fade: 0px;
  position: relative;
  flex: 1 1 auto;
  min-block-size: 0;
  overflow-y: auto;
  overflow-x: hidden;
  padding-inline-end: 2px;
  scrollbar-width: thin;
  scrollbar-color: color-mix(in srgb, var(--gn-ink) 20%, transparent) transparent;
}
.gn-sidebar-body[data-scrollable="true"] {
  mask-image: linear-gradient(transparent, black var(--gn-list-start-fade),
    black calc(100% - var(--gn-list-end-fade)), transparent);
}
.gn-sidebar-body[data-scroll-start="true"] { --gn-list-start-fade: 12px; }
.gn-sidebar-body[data-scroll-end="true"] { --gn-list-end-fade: 16px; }
.gn-sidebar-body:focus-within { mask-image: none; }
.gn-sidebar[data-expanded="false"] .gn-sidebar-body[data-scrollable="false"] { overflow: visible; }
.gn-sidebar-brand, .gn-sidebar-search, .gn-sidebar-footer { flex-shrink: 0; }

.gn-sidebar-selection {
  position: absolute;
  inset: 0 2px auto 0;
  height: 40px;
  opacity: 0;
  border-radius: 14px;
  pointer-events: none;
  background: color-mix(in srgb, var(--gn-selection) calc(var(--gn-strength) * 90%), transparent);
  box-shadow:
    inset 0 1px 1px color-mix(in srgb, var(--gn-edge-light) calc(var(--gn-strength) * 75%), transparent),
    inset 0 -1px 1px color-mix(in srgb, var(--gn-line) calc(var(--gn-strength) * 80%), transparent),
    0 6px 16px -8px color-mix(in srgb, var(--gn-accent) 42%, transparent);
}
.dark .gn-sidebar-selection {
  box-shadow:
    inset 0 1px 1px rgba(255, 255, 255, 0.16),
    inset 0 -1px 1px rgba(0, 0, 0, 0.25),
    0 8px 18px -8px color-mix(in srgb, var(--gn-accent) 40%, transparent);
}

.gn-sidebar-group + .gn-sidebar-group {
  margin-block-start: 10px;
  padding-block-start: 10px;
  border-block-start: 1px solid var(--gn-line);
}
.gn-sidebar-group p {
  margin: 0 10px 4px;
  color: var(--gn-muted);
  font-size: 0.65rem;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
}
.gn-sidebar-group ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 2px; }
.gn-sidebar-row { display: flex; align-items: center; gap: 2px; }
.gn-sidebar-row a, .gn-sidebar-children a, .gn-sidebar-account {
  display: flex;
  align-items: center;
  position: relative;
  gap: 10px;
  min-block-size: 40px;
  padding-inline: 11px;
  border-radius: 14px;
  min-inline-size: 0;
  transition: background-color 180ms ease, color 180ms ease;
}
.gn-sidebar-row a { flex: 1; }
.gn-sidebar-app-pill {
  margin-inline-start: auto;
  flex: none;
  padding: 2px 6px;
  border-radius: 7px;
  font-size: 0.6rem;
  font-weight: 700;
  letter-spacing: 0.02em;
  color: var(--gn-muted);
  background: color-mix(in srgb, var(--gn-card) 62%, transparent);
  border: 1px solid var(--gn-line);
  white-space: nowrap;
}
.gn-sidebar-icon {
  display: grid;
  place-items: center;
  flex: 0 0 18px;
  color: var(--gn-muted);
  transition: color 180ms ease, transform 180ms cubic-bezier(0.16, 1, 0.3, 1);
}
.gn-sidebar a:hover .gn-sidebar-icon {
  color: var(--gn-ink);
  transform: scale(1.05);
}
.gn-sidebar a[data-selected="true"] .gn-sidebar-icon {
  color: var(--gn-ink);
}
.gn-sidebar-label {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 0.8125rem;
  font-weight: 500;
  letter-spacing: -0.005em;
}
.gn-sidebar a[data-selected="true"] {
  font-weight: 700;
  color: var(--gn-ink);
}
.gn-sidebar a[data-selected="true"] .gn-sidebar-label {
  font-weight: 700;
}
.gn-sidebar a[data-selected="true"]::after {
  content: "";
  margin-inline-start: auto;
  flex: 0 0 5px;
  block-size: 5px;
  border-radius: 50%;
  background: var(--gn-accent);
  box-shadow: 0 0 8px color-mix(in srgb, var(--gn-accent) 70%, transparent);
}
.gn-sidebar-disclosure svg {
  inline-size: 14px;
  block-size: 14px;
  transition: transform 200ms cubic-bezier(0.16, 1, 0.3, 1);
}
.gn-sidebar-disclosure[aria-expanded="false"] svg { transform: rotate(-90deg); }
.gn-sidebar-group .gn-sidebar-children {
  margin-inline-start: 19px;
  margin-block-start: 2px;
  border-inline-start: 1px solid var(--gn-line);
  padding-inline-start: 6px;
}
.gn-sidebar-children a { padding-inline-start: 9px; min-block-size: 36px; }
.gn-sidebar-children svg { inline-size: 15px; block-size: 15px; }
.gn-sidebar-badge {
  inline-size: 6px;
  block-size: 6px;
  flex: none;
  border-radius: 50%;
  background: var(--gn-accent);
}
.gn-sidebar-empty {
  margin: 0;
  padding: 16px 8px;
  color: var(--gn-muted);
  font-size: 0.78rem;
  text-align: center;
}

.gn-sidebar-footer {
  margin-block-start: 8px;
  padding-block-start: 9px;
  border-block-start: 1px solid var(--gn-line);
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.gn-sidebar-account {
  inline-size: 100%;
  border: 0;
  background: transparent;
  text-align: left;
  min-block-size: 50px;
  padding: 6px 8px;
  border-radius: 14px;
}
.gn-sidebar-account:hover {
  background: color-mix(in srgb, var(--gn-card) 35%, transparent);
}
.dark .gn-sidebar-account:hover {
  background: rgba(255, 255, 255, 0.06);
}
.gn-sidebar-account[aria-current="page"],
.gn-sidebar-account[aria-expanded="true"] {
  background: var(--gn-selection);
}
.gn-sidebar-avatar {
  border-radius: 50%;
  inline-size: 34px;
  block-size: 34px;
  font-size: 0.6875rem;
  font-weight: 700;
  background: linear-gradient(135deg, var(--gn-accent), color-mix(in srgb, var(--gn-accent) 72%, var(--gn-ink)));
  color: var(--gn-accent-ink);
}
.gn-sidebar-account > svg {
  margin-inline-start: auto;
  inline-size: 15px;
  block-size: 15px;
  color: var(--gn-muted);
}

.gn-sidebar[data-expanded="false"] :is(.gn-sidebar-row a, .gn-sidebar-account) {
  justify-content: center;
  padding-inline: 0;
}
.gn-sidebar[data-expanded="false"] .gn-sidebar-row a[data-selected="true"]::after {
  position: absolute;
  inset-inline-end: 4px;
  inset-block-start: 6px;
}
.gn-sidebar[data-expanded="false"] .gn-sidebar-label {
  display: none;
  position: absolute;
  inset-inline-start: calc(100% + 10px);
  z-index: 40;
  inline-size: max-content;
  max-inline-size: 180px;
  padding: 6px 11px;
  background: var(--glass-bg-popover, var(--gn-card));
  backdrop-filter: blur(18px) saturate(155%);
  -webkit-backdrop-filter: blur(18px) saturate(155%);
  border: 1px solid var(--gn-line);
  border-radius: 10px;
  box-shadow: 0 10px 24px -8px color-mix(in srgb, var(--gn-shadow) 42%, transparent);
}
.gn-sidebar[data-expanded="false"] a:is(:hover, :focus-visible) .gn-sidebar-label {
  display: block;
}

@media (forced-colors: active) {
  .gn-sidebar a { color: LinkText; }
  .gn-sidebar a[data-selected="true"], .gn-sidebar-account[aria-current] { border: 1px solid Highlight; }
  .gn-sidebar-search { border-color: CanvasText; }
}
`;

const clearNavigationGlass = {
  blur: 18,
  opacity: 0.14,
  saturation: 1.5,
  edge: 0.85,
  distortion: 22,
};

type GlassSettings = {
  blur: number;
  opacity: number;
  saturation: number;
  tint: string;
  edge: number;
  distortion: number;
};

type GlassNavItem = {
  id: string;
  label: string;
  href: string;
  icon: ReactNode;
  badge?: string;
};

type GlobalSearchItem = GlassNavItem & {
  appKey: string;
  appLabel: string;
};

type NavigationGlassProps = {
  glass?: Partial<GlassSettings>;
  theme?: "light" | "dark";
  accent?: string;
  motion?: boolean;
  effects?: { speed?: number };
  className?: string;
  style?: CSSProperties;
};

function isPlainNavigation(event: MouseEvent<HTMLAnchorElement>) {
  return (
    !event.defaultPrevented &&
    event.button === 0 &&
    !event.ctrlKey &&
    !event.metaKey &&
    !event.shiftKey &&
    !event.altKey &&
    event.currentTarget.target !== "_blank"
  );
}

const range = (value: number | undefined, fallback: number, min: number, max: number) =>
  typeof value === "number" && Number.isFinite(value)
    ? Math.min(max, Math.max(min, value))
    : fallback;

const clampEffect = (value = 1) =>
  Number.isFinite(value) ? Math.max(0, Math.min(1.5, value)) : 1;

const navigationSpeed = (speed?: number) => range(speed, 1, 0.5, 2);

function useNavigationReducedMotion(motion: boolean) {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(media.matches);
    media.addEventListener("change", update);
    update();
    return () => media.removeEventListener("change", update);
  }, []);
  return reduced || !motion;
}

const svgNamespace = "http://www.w3.org/2000/svg";

function roundedDistance(
  x: number,
  y: number,
  halfWidth: number,
  halfHeight: number,
  radius: number
) {
  const dx = Math.abs(x) - halfWidth + radius;
  const dy = Math.abs(y) - halfHeight + radius;
  return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - radius;
}

function useNavigationRefraction(scope: RefObject<HTMLDivElement | null>, distortion: number) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  useEffect(() => {
    const root = scope.current;
    const svgBackdrop =
      /Chrome|Chromium|Edg/.test(navigator.userAgent) && !/CriOS/.test(navigator.userAgent);
    if (
      !root ||
      distortion === 0 ||
      !svgBackdrop ||
      !CSS.supports("backdrop-filter", "url(#lens)")
    ) {
      return;
    }

    const preference = window.matchMedia(
      "(prefers-reduced-transparency: reduce), (prefers-contrast: more), (forced-colors: active)"
    );
    const svg = document.createElementNS(svgNamespace, "svg");
    svg.setAttribute("class", "gn-filter-defs");
    svg.setAttribute("width", "0");
    svg.setAttribute("height", "0");
    svg.setAttribute("aria-hidden", "true");
    const definitions = document.createElementNS(svgNamespace, "defs");
    svg.append(definitions);
    root.append(svg);

    let frame = 0;
    const surfaces = Array.from(root.querySelectorAll<HTMLElement>("[data-gn-lens]"));
    const signatures = new Map<HTMLElement, string>();
    const clear = (surface: HTMLElement) => {
      surface.style.removeProperty("--gn-displacement");
      surface.style.removeProperty("--gn-lens-mask");
      signatures.delete(surface);
    };

    function build() {
      frame = 0;
      for (const [index, surface] of surfaces.entries()) {
        if (preference.matches || !surface.offsetWidth || !surface.offsetHeight) {
          clear(surface);
          continue;
        }
        const width = surface.offsetWidth;
        const height = surface.offsetHeight;
        const radius = Math.min(
          parseFloat(getComputedStyle(surface).borderTopLeftRadius) || 26,
          width / 2,
          height / 2
        );
        const signature = [width, height, radius].join(":");
        if (signatures.get(surface) === signature) continue;

        const map = document.createElement("canvas");
        map.width = Math.min(224, Math.ceil(width / 2));
        map.height = Math.min(256, Math.ceil(height / 2));
        const ctx = map.getContext("2d");
        if (!ctx) continue;
        const image = ctx.createImageData(map.width, map.height);
        const bevel = Math.min(18, height / 4);
        const distance = (x: number, y: number) =>
          roundedDistance(x - width / 2, y - height / 2, width / 2, height / 2, radius);

        for (let row = 0; row < map.height; row++) {
          for (let column = 0; column < map.width; column++) {
            const x = ((column + 0.5) * width) / map.width;
            const y = ((row + 0.5) * height) / map.height;
            const d = distance(x, y);
            const bend = d < 0 ? Math.sin(Math.min(1, -d / bevel) * Math.PI) : 0;
            const dx = distance(x + 1, y) - distance(x - 1, y);
            const dy = distance(x, y + 1) - distance(x, y - 1);
            const length = Math.hypot(dx, dy) || 1;
            const pixel = (row * map.width + column) * 4;
            image.data[pixel] = 128 + (dx / length) * bend * 110;
            image.data[pixel + 1] = 128 + (dy / length) * bend * 110;
            image.data[pixel + 2] = 128;
            image.data[pixel + 3] = 255;
          }
        }

        ctx.putImageData(image, 0, 0);
        const filterId = `gn-optics-${id}-${index}`;
        const maskId = `${filterId}-boundary`;
        const filter = document.createElementNS(svgNamespace, "filter");
        const lens = document.createElementNS(svgNamespace, "feImage");
        const displacement = document.createElementNS(svgNamespace, "feDisplacementMap");
        const attributes = (element: SVGElement, values: Record<string, string>) => {
          for (const [key, value] of Object.entries(values)) element.setAttribute(key, value);
        };
        attributes(filter, {
          id: filterId,
          x: "0",
          y: "0",
          width: "100%",
          height: "100%",
          "color-interpolation-filters": "sRGB",
        });
        attributes(lens, {
          href: map.toDataURL(),
          width: "100%",
          height: "100%",
          preserveAspectRatio: "none",
          result: "lens",
        });
        attributes(displacement, {
          in: "SourceGraphic",
          in2: "lens",
          scale: String(distortion),
          xChannelSelector: "R",
          yChannelSelector: "G",
        });
        filter.append(lens, displacement);
        definitions.querySelector(`#${filterId}`)?.remove();
        definitions.append(filter);

        definitions.querySelector(`#${maskId}`)?.remove();
        const bounds = document.createElementNS(svgNamespace, "mask");
        const shape = document.createElementNS(svgNamespace, "rect");
        attributes(bounds, {
          id: maskId,
          maskUnits: "userSpaceOnUse",
          maskContentUnits: "userSpaceOnUse",
          x: "0",
          y: "0",
          width: String(width),
          height: String(height),
        });
        attributes(shape, {
          width: String(width),
          height: String(height),
          rx: String(radius),
          fill: "white",
        });
        bounds.append(shape);
        definitions.append(bounds);
        surface.style.setProperty("--gn-lens-mask", `url(#${maskId})`);

        surface.style.setProperty("--gn-displacement", `url(#${filterId})`);
        signatures.set(surface, signature);
      }
    }

    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(build);
    };
    const observer = new ResizeObserver(schedule);
    surfaces.forEach((surface) => observer.observe(surface));
    preference.addEventListener("change", schedule);
    root.addEventListener("glass:settled", schedule);
    schedule();
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      preference.removeEventListener("change", schedule);
      root.removeEventListener("glass:settled", schedule);
      surfaces.forEach(clear);
      svg.remove();
    };
  }, [scope, id, distortion]);
}

function NavigationGlass({
  glass,
  theme,
  accent,
  motion = true,
  className = "",
  style,
  children,
}: NavigationGlassProps & { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const material = clearNavigationGlass;
  const distortion = range(glass?.distortion, material.distortion, 0, 60);
  useNavigationRefraction(root, distortion);
  const materialStyle = {
    "--gn-blur": `${range(glass?.blur, material.blur, 0, 40)}px`,
    "--gn-opacity": range(glass?.opacity, material.opacity, 0.04, 0.95),
    "--gn-saturation": range(glass?.saturation, material.saturation, 0.5, 2),
    "--gn-edge": range(glass?.edge, material.edge, 0, 1),
    "--gn-bend": distortion / 60,
    ...(glass?.tint ? { "--gn-tint": glass.tint } : {}),
    ...(accent ? { "--gn-accent": accent } : {}),
    ...style,
  } as CSSProperties;
  return (
    <div
      ref={root}
      className={`gn-scope ${className}`}
      data-gn-theme={theme}
      data-motion={motion ? "on" : "off"}
      style={materialStyle}
    >
      <style>{navigationStyles}</style>
      {children}
    </div>
  );
}

gsap.registerPlugin(Flip, useGSAP);

type GlassSidebarItem = GlassNavItem & { children?: GlassNavItem[] };
type GlassNavGroup = { label: string; items: GlassSidebarItem[] };
type ExpandableGlassSidebarProps = NavigationGlassProps & {
  groups: GlassNavGroup[];
  /** Optional cross-app search pool (all accessible pages across all permitted apps). */
  globalSearchItems?: GlobalSearchItem[];
  activeId?: string;
  brand?: string;
  brandDetail?: string;
  brandHref?: string;
  brandIcon?: ReactNode;
  account?: { id?: string; name: string; detail: string; initials: string; href: string };
  /** Rendered inside the sidebar footer above the account row (theme/language/settings). */
  footerControls?: (expanded: boolean) => ReactNode;
  /** Optional custom account renderer (e.g. interactive account popover menu). */
  renderAccount?: (expanded: boolean) => ReactNode;
  /** Increment to programmatically focus the sidebar search input (e.g. ⌘K). */
  focusSearchSignal?: number;
  expanded?: boolean;
  defaultExpanded?: boolean;
  selectionLight?: number;
  searchPlaceholder?: string;
  emptySearchText?: string;
  emptyText?: string;
  collapseLabel?: string;
  expandLabel?: string;
  crossAppGroupLabel?: string;
  clearSearchLabel?: string;
  matchingPagesLabel?: string;
  showCollapseButton?: boolean;
  onCloseMobile?: () => void;
  onExpandedChange?: (expanded: boolean) => void;
  onNavigate?: (item: GlassNavItem, event: MouseEvent<HTMLAnchorElement>) => void;
  onQuickNavigate?: (href: string) => void;
};

export function LiquidGlassExpandableSidebar({
  groups,
  globalSearchItems,
  activeId,
  brand = "Workspace",
  brandDetail,
  brandHref = "/",
  brandIcon,
  account,
  footerControls,
  renderAccount,
  focusSearchSignal = 0,
  expanded: controlled,
  defaultExpanded = true,
  onExpandedChange,
  onNavigate,
  onQuickNavigate,
  onCloseMobile,
  showCollapseButton = true,
  searchPlaceholder = "Cari halaman...",
  emptySearchText = "Tidak ada halaman yang cocok.",
  emptyText = "Belum ada halaman tersedia.",
  collapseLabel = "Ciutkan navigasi",
  expandLabel = "Perluas navigasi",
  crossAppGroupLabel = "Semua Aplikasi",
  clearSearchLabel = "Hapus pencarian",
  matchingPagesLabel = "Halaman yang cocok ditampilkan.",
  motion = true,
  selectionLight = 1,
  effects,
  ...material
}: ExpandableGlassSidebarProps) {
  const [localExpanded, setLocalExpanded] = useState(defaultExpanded);
  const [search, setSearch] = useState("");
  const [closedGroups, setClosedGroups] = useState<Set<string>>(() => new Set());
  const expanded = controlled ?? localExpanded;
  const query = expanded ? search.trim().toLowerCase() : "";
  const root = useRef<HTMLElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const marker = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const toggleButton = useRef<HTMLButtonElement>(null);
  const searchBox = useRef<HTMLDivElement>(null);
  const bodyId = useId();
  const flip = useRef<ReturnType<typeof Flip.getState> | null>(null);
  const reduced = useNavigationReducedMotion(motion);
  const speed = navigationSpeed(effects?.speed);

  // Cross-app search results (searches ALL accessible apps when query is active)
  const crossAppMatches =
    query && globalSearchItems
      ? globalSearchItems.filter(
          (i) =>
            i.label.toLowerCase().includes(query) ||
            i.appLabel.toLowerCase().includes(query) ||
            i.href.toLowerCase().includes(query)
        )
      : [];

  const useCrossAppSearch = Boolean(query && globalSearchItems);

  const filtered = groups.map((group) => ({
    label: group.label,
    items: group.items.filter(
      (item) =>
        item.label.toLowerCase().includes(query) ||
        item.children?.some((child) => child.label.toLowerCase().includes(query))
    ),
  }));

  const hasResults = useCrossAppSearch
    ? crossAppMatches.length > 0
    : filtered.some((group) => group.items.length > 0);

  const toggle = () => {
    if (root.current && !reduced) flip.current = Flip.getState(root.current);
    if (controlled === undefined) setLocalExpanded(!expanded);
    onExpandedChange?.(!expanded);
  };
  const clearSearch = () => {
    setSearch("");
    input.current?.focus();
  };
  const toggleGroup = (id: string) => {
    setClosedGroups((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };
  const navigate = (item: GlassNavItem, event: MouseEvent<HTMLAnchorElement>) => {
    if (isPlainNavigation(event)) {
      if (useCrossAppSearch) setSearch("");
      onNavigate?.(item, event);
    }
  };

  // Focus search input when ⌘K signal increments
  useEffect(() => {
    if (focusSearchSignal <= 0 || !expanded) return;
    const t = setTimeout(() => {
      input.current?.focus();
      input.current?.select();
    }, 60);
    return () => clearTimeout(t);
  }, [focusSearchSignal, expanded]);

  useEffect(() => {
    if (expanded) return;
    setSearch("");
    if (
      searchBox.current?.contains(document.activeElement) ||
      (body.current?.contains(document.activeElement) &&
        (document.activeElement instanceof HTMLButtonElement ||
          document.activeElement?.closest(".gn-sidebar-children")))
    ) {
      toggleButton.current?.focus();
    }
  }, [expanded]);

  useGSAP(
    () => {
      const snapshot = flip.current;
      flip.current = null;
      if (snapshot && root.current && !reduced) {
        Flip.from(snapshot, {
          targets: root.current,
          duration: 0.45 / speed,
          ease: "power2.inOut",
          scale: false,
          onComplete: () => {
            root.current?.closest(".gn-scope")?.dispatchEvent(new Event("glass:settled"));
          },
        });
      } else if (reduced && root.current) {
        Flip.killFlipsOf(root.current, true);
      }
    },
    { scope: root, dependencies: [expanded, reduced, speed] }
  );

  useGSAP(
    (context) => {
      const list = body.current;
      const light = marker.current;
      if (!list || !light) return;
      let tween: gsap.core.Tween | undefined;
      const updateScrollEdges = () => {
        const remaining = list.scrollHeight - list.clientHeight;
        list.dataset.scrollable = String(remaining > 1);
        list.dataset.scrollStart = String(list.scrollTop > 1);
        list.dataset.scrollEnd = String(remaining - list.scrollTop > 1);
      };
      const update = () => {
        updateScrollEdges();
        const selected = list.querySelector<HTMLElement>('[data-selected="true"]');
        tween?.kill();
        if (!selected || useCrossAppSearch) {
          light.style.opacity = "0";
          return;
        }
        let top = 0;
        for (
          let node: HTMLElement | null = selected;
          node && node !== list;
          node = node.offsetParent as HTMLElement | null
        ) {
          top += node.offsetTop;
        }
        const animate = !reduced && light.style.opacity === "1";
        context.ignore(() => {
          tween = gsap.to(light, {
            y: top,
            height: selected.offsetHeight,
            opacity: 1,
            duration: animate ? 0.36 / speed : 0,
            ease: "power2.out",
          });
        });
      };
      update();
      const resize = new ResizeObserver((entries) => {
        if (entries.some((entry) => entry.target === list)) update();
      });
      resize.observe(list);
      list.addEventListener("scroll", updateScrollEdges, { passive: true });
      return () => {
        resize.disconnect();
        list.removeEventListener("scroll", updateScrollEdges);
        tween?.kill();
      };
    },
    {
      scope: root,
      dependencies: [
        activeId,
        query,
        expanded,
        closedGroups,
        groups,
        reduced,
        speed,
        useCrossAppSearch,
      ],
      revertOnUpdate: true,
    }
  );

  const currentAccount = account?.id !== undefined && account.id === activeId;
  return (
    <NavigationGlass {...material} motion={motion}>
      <nav
        className="gn-sidebar"
        ref={root}
        data-expanded={expanded}
        aria-label={`${brand} navigation`}
        style={{ "--gn-strength": clampEffect(selectionLight) } as CSSProperties}
      >
        <div className="gn-sidebar-surface gn-material" data-gn-lens="sidebar" aria-hidden="true" />
        <div className="gn-sidebar-brand">
          <a
            href={brandHref}
            className="gn-sidebar-brand-link"
            onClick={(event) => {
              navigate({ id: "__brand__", label: brand, href: brandHref, icon: null }, event);
            }}
          >
            <span className="gn-sidebar-mark" aria-hidden="true">
              {brandIcon ?? <PanelsTopLeft />}
            </span>
            {expanded && (
              <div className="gn-sidebar-brand-copy">
                <strong>{brand}</strong>
                {brandDetail && <small>{brandDetail}</small>}
              </div>
            )}
          </a>
          <div className="gn-sidebar-brand-actions">
            {onCloseMobile ? (
              <button
                type="button"
                className="gn-sidebar-icon-btn"
                aria-label="Tutup menu"
                onClick={onCloseMobile}
              >
                <X aria-hidden="true" />
              </button>
            ) : (
              showCollapseButton && (
                <button
                  type="button"
                  ref={toggleButton}
                  className="gn-sidebar-icon-btn"
                  aria-expanded={expanded}
                  aria-controls={bodyId}
                  aria-label={expanded ? collapseLabel : expandLabel}
                  title={expanded ? `${collapseLabel} (⌘B)` : `${expandLabel} (⌘B)`}
                  onClick={toggle}
                >
                  {expanded ? (
                    <ArrowLeftToLine aria-hidden="true" />
                  ) : (
                    <ArrowRightFromLine aria-hidden="true" />
                  )}
                </button>
              )
            )}
          </div>
        </div>

        {/* Cross-App Search Bar (replaces old topbar ⌘K search!) */}
        {expanded ? (
          <div className="gn-sidebar-search" ref={searchBox}>
            <Search aria-hidden="true" />
            <input
              ref={input}
              type="search"
              data-plain-input
              aria-label={searchPlaceholder}
              placeholder={searchPlaceholder}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Escape" && search) {
                  event.preventDefault();
                  event.stopPropagation();
                  clearSearch();
                } else if (event.key === "Enter" && useCrossAppSearch && crossAppMatches.length > 0) {
                  event.preventDefault();
                  const first = crossAppMatches[0];
                  setSearch("");
                  onQuickNavigate?.(first.href);
                }
              }}
            />
            {search ? (
              <button
                type="button"
                className="gn-sidebar-icon-btn"
                aria-label={clearSearchLabel}
                onClick={clearSearch}
              >
                <X aria-hidden="true" />
              </button>
            ) : (
              <kbd className="gn-sidebar-kbd">⌘K</kbd>
            )}
          </div>
        ) : (
          <div style={{ display: "flex", justifyContent: "center", marginBlockEnd: "10px" }}>
            <button
              type="button"
              className="gn-sidebar-icon-btn"
              title={`${searchPlaceholder} (⌘K)`}
              aria-label={searchPlaceholder}
              onClick={() => {
                if (controlled === undefined) setLocalExpanded(true);
                onExpandedChange?.(true);
                setTimeout(() => input.current?.focus(), 100);
              }}
            >
              <Search aria-hidden="true" />
            </button>
          </div>
        )}

        <div className="gn-sidebar-body" ref={body} id={bodyId}>
          <div className="gn-sidebar-selection" ref={marker} aria-hidden="true" />

          {useCrossAppSearch ? (
            <div className="gn-sidebar-group">
              <p>{crossAppGroupLabel} ({crossAppMatches.length})</p>
              <ul>
                {crossAppMatches.map((item) => (
                  <li key={`${item.appKey}-${item.href}`}>
                    <div className="gn-sidebar-row">
                      <a
                        href={item.href}
                        data-selected={item.href === activeId}
                        onClick={(event) => navigate(item, event)}
                      >
                        <span className="gn-sidebar-icon" aria-hidden="true">
                          {item.icon}
                        </span>
                        <span className="gn-sidebar-label">{item.label}</span>
                        <span className="gn-sidebar-app-pill">{item.appLabel}</span>
                      </a>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            filtered
              .filter((group) => group.items.length > 0)
              .map((group) => (
                <div className="gn-sidebar-group" key={group.label}>
                  {expanded && <p>{group.label}</p>}
                  <ul aria-label={group.label}>
                    {group.items.map((item) => {
                      const children = item.label.toLowerCase().includes(query)
                        ? item.children
                        : item.children?.filter((child) =>
                            child.label.toLowerCase().includes(query)
                          );
                      const open = expanded && (!!query || !closedGroups.has(item.id));
                      const childIsCurrent = item.children?.some((child) => child.id === activeId);
                      const current = item.id === activeId;
                      const currentBranch = childIsCurrent && !open;
                      const panelId = `${bodyId}-${encodeURIComponent(item.id)}`;
                      return (
                        <li key={item.id}>
                          <div className="gn-sidebar-row">
                            <a
                              href={item.href}
                              data-selected={current || !!currentBranch}
                              aria-label={item.badge ? `${item.label}, ${item.badge}` : item.label}
                              aria-current={current ? "page" : currentBranch ? "location" : undefined}
                              onClick={(event) => navigate(item, event)}
                            >
                              <span className="gn-sidebar-icon" aria-hidden="true">
                                {item.icon}
                              </span>
                              <span className="gn-sidebar-label" aria-hidden="true">
                                {item.label}
                              </span>
                              {expanded && item.badge && (
                                <span className="gn-sidebar-badge" aria-hidden="true" />
                              )}
                            </a>
                            {expanded && !!children?.length && !query && (
                              <button
                                type="button"
                                className="gn-sidebar-disclosure gn-sidebar-icon-btn"
                                aria-label={`${item.label} submenu`}
                                aria-expanded={open}
                                aria-controls={panelId}
                                onClick={() => toggleGroup(item.id)}
                              >
                                <ChevronDown aria-hidden="true" />
                              </button>
                            )}
                          </div>
                          {!!children?.length && (
                            <ul className="gn-sidebar-children" id={panelId} hidden={!open}>
                              {children.map((child) => (
                                <li key={child.id}>
                                  <a
                                    href={child.href}
                                    aria-current={child.id === activeId ? "page" : undefined}
                                    data-selected={child.id === activeId}
                                    onClick={(event) => navigate(child, event)}
                                  >
                                    <span className="gn-sidebar-icon" aria-hidden="true">
                                      {child.icon}
                                    </span>
                                    <span className="gn-sidebar-label">{child.label}</span>
                                  </a>
                                </li>
                              ))}
                            </ul>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))
          )}

          <p role="status" className={hasResults ? "gn-sr-only" : "gn-sidebar-empty"}>
            {!hasResults && (query ? emptySearchText : emptyText)}
            {hasResults && query && matchingPagesLabel}
          </p>
        </div>

        {(footerControls || renderAccount || account) && (
          <div className="gn-sidebar-footer">
            {footerControls && footerControls(expanded)}
            {renderAccount ? (
              renderAccount(expanded)
            ) : (
              account && (
                <a
                  className="gn-sidebar-account"
                  href={account.href}
                  aria-label={expanded ? undefined : account.name}
                  aria-current={currentAccount ? "page" : undefined}
                  onClick={(event) => {
                    if (account.id) {
                      navigate(
                        { id: account.id, label: account.name, href: account.href, icon: null },
                        event
                      );
                    }
                  }}
                >
                  <span className="gn-sidebar-avatar" aria-hidden="true">
                    {account.initials}
                  </span>
                  <span className="gn-sidebar-label" aria-hidden={!expanded || undefined}>
                    <strong>{account.name}</strong> <small>{account.detail}</small>
                  </span>
                  {expanded && <ChevronRight aria-hidden="true" />}
                </a>
              )
            )}
          </div>
        )}
      </nav>
    </NavigationGlass>
  );
}

export default LiquidGlassExpandableSidebar;
export type {
  ExpandableGlassSidebarProps,
  GlassNavItem,
  NavigationGlassProps,
  GlassSettings,
  GlassNavGroup,
  GlassSidebarItem,
  GlobalSearchItem,
};

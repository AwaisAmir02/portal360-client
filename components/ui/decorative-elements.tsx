"use client";

/**
 * Reusable decorative SVG elements for landing page sections.
 * All are pointer-events-none, aria-hidden, absolutely positioned.
 */

// ─── Floating dot grid ────────────────────────────────────────────────────────
export function DotGrid({
  cols = 6,
  rows = 4,
  gap = 24,
  color = "currentColor",
  opacity = 0.12,
  className = "",
}: {
  cols?: number;
  rows?: number;
  gap?: number;
  color?: string;
  opacity?: number;
  className?: string;
}) {
  const w = (cols - 1) * gap;
  const h = (rows - 1) * gap;
  return (
    <svg
      aria-hidden
      className={`pointer-events-none absolute ${className}`}
      width={w + 8}
      height={h + 8}
      viewBox={`0 0 ${w + 8} ${h + 8}`}
      fill="none"
    >
      {Array.from({ length: rows }).map((_, r) =>
        Array.from({ length: cols }).map((_, c) => (
          <circle
            key={`${r}-${c}`}
            cx={c * gap + 4}
            cy={r * gap + 4}
            r={2}
            fill={color}
            opacity={opacity}
          />
        )),
      )}
    </svg>
  );
}

// ─── Curved arrow ─────────────────────────────────────────────────────────────
export function CurvedArrow({
  color = "#8B5CF6",
  opacity = 0.18,
  className = "",
  flip = false,
}: {
  color?: string;
  opacity?: number;
  className?: string;
  flip?: boolean;
}) {
  return (
    <svg
      aria-hidden
      className={`pointer-events-none absolute ${className}`}
      width="120"
      height="80"
      viewBox="0 0 120 80"
      fill="none"
      style={flip ? { transform: "scaleX(-1)" } : undefined}
    >
      <path
        d="M10 70 C 30 10, 90 10, 110 40"
        stroke={color}
        strokeWidth="2"
        strokeDasharray="5 4"
        opacity={opacity}
        strokeLinecap="round"
      />
      {/* Arrowhead */}
      <path
        d="M105 32 L110 40 L102 42"
        stroke={color}
        strokeWidth="2"
        opacity={opacity}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </svg>
  );
}

// ─── Diagonal line group ──────────────────────────────────────────────────────
export function DiagonalLines({
  color = "#8B5CF6",
  opacity = 0.1,
  className = "",
}: {
  color?: string;
  opacity?: number;
  className?: string;
}) {
  return (
    <svg
      aria-hidden
      className={`pointer-events-none absolute ${className}`}
      width="80"
      height="80"
      viewBox="0 0 80 80"
      fill="none"
    >
      {[0, 16, 32, 48, 64].map((offset) => (
        <line
          key={offset}
          x1={offset}
          y1={0}
          x2={offset + 16}
          y2={80}
          stroke={color}
          strokeWidth="1.5"
          opacity={opacity}
          strokeLinecap="round"
        />
      ))}
    </svg>
  );
}

// ─── Plus / cross mark ────────────────────────────────────────────────────────
export function PlusMark({
  color = "#3A67EC",
  opacity = 0.2,
  size = 16,
  className = "",
}: {
  color?: string;
  opacity?: number;
  size?: number;
  className?: string;
}) {
  const half = size / 2;
  return (
    <svg
      aria-hidden
      className={`pointer-events-none absolute ${className}`}
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      fill="none"
    >
      <line x1={half} y1={0} x2={half} y2={size} stroke={color} strokeWidth="1.5" opacity={opacity} strokeLinecap="round" />
      <line x1={0} y1={half} x2={size} y2={half} stroke={color} strokeWidth="1.5" opacity={opacity} strokeLinecap="round" />
    </svg>
  );
}

// ─── Circle ring ──────────────────────────────────────────────────────────────
export function CircleRing({
  color = "#8B5CF6",
  opacity = 0.12,
  size = 80,
  strokeWidth = 1.5,
  className = "",
}: {
  color?: string;
  opacity?: number;
  size?: number;
  strokeWidth?: number;
  className?: string;
}) {
  const r = size / 2 - strokeWidth;
  return (
    <svg
      aria-hidden
      className={`pointer-events-none absolute ${className}`}
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      fill="none"
    >
      <circle cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={strokeWidth} opacity={opacity} strokeDasharray="6 4" />
    </svg>
  );
}

// ─── Horizontal dashed line ───────────────────────────────────────────────────
export function DashedLine({
  color = "#3A67EC",
  opacity = 0.15,
  width = 120,
  vertical = false,
  className = "",
}: {
  color?: string;
  opacity?: number;
  width?: number;
  vertical?: boolean;
  className?: string;
}) {
  return (
    <svg
      aria-hidden
      className={`pointer-events-none absolute ${className}`}
      width={vertical ? 2 : width}
      height={vertical ? width : 2}
      viewBox={vertical ? `0 0 2 ${width}` : `0 0 ${width} 2`}
      fill="none"
    >
      {vertical ? (
        <line x1={1} y1={0} x2={1} y2={width} stroke={color} strokeWidth="1.5" strokeDasharray="6 5" opacity={opacity} strokeLinecap="round" />
      ) : (
        <line x1={0} y1={1} x2={width} y2={1} stroke={color} strokeWidth="1.5" strokeDasharray="6 5" opacity={opacity} strokeLinecap="round" />
      )}
    </svg>
  );
}

// ─── Small floating dot (single) ─────────────────────────────────────────────
export function FloatDot({
  color = "#FBAF1A",
  opacity = 0.35,
  size = 8,
  className = "",
}: {
  color?: string;
  opacity?: number;
  size?: number;
  className?: string;
}) {
  return (
    <svg
      aria-hidden
      className={`pointer-events-none absolute ${className}`}
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      fill="none"
    >
      <circle cx={size / 2} cy={size / 2} r={size / 2} fill={color} opacity={opacity} />
    </svg>
  );
}

// ─── Corner bracket ───────────────────────────────────────────────────────────
export function CornerBracket({
  color = "#8B5CF6",
  opacity = 0.18,
  size = 24,
  className = "",
  flip = false,
}: {
  color?: string;
  opacity?: number;
  size?: number;
  className?: string;
  flip?: boolean;
}) {
  return (
    <svg
      aria-hidden
      className={`pointer-events-none absolute ${className}`}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      style={flip ? { transform: "rotate(180deg)" } : undefined}
    >
      <path d="M2 12 L2 2 L12 2" stroke={color} strokeWidth="2" opacity={opacity} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

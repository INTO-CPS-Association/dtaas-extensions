import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import type { Point } from '../core';

interface SparklineProps {
  /** The readings to draw, oldest first, in the unit the card shows. */
  readonly points: readonly Point[];
  /** The time window the width spans, in milliseconds. */
  readonly from: number;
  readonly to: number;
  /** Times to mark with a vertical line, such as each watering. */
  readonly markers?: readonly number[];
  /** What the chart shows, for a screen reader. */
  readonly label: string;
}

// The drawing is made in this box and stretched to the card's width.
const WIDTH = 300;
const HEIGHT = 64;
const MARGIN = 4;

/** The vertical span of the values, widened when they are all equal. */
function spanOf(points: readonly Point[]): [number, number] {
  const values = points.map((point) => point.value);
  const low = Math.min(...values);
  const high = Math.max(...values);
  return low === high ? [low - 1, high + 1] : [low, high];
}

/** The SVG path through the points, inside the window. */
function pathOf(points: readonly Point[], from: number, to: number): string {
  const [low, high] = spanOf(points);
  const x = (ts: number) => ((ts - from) / Math.max(to - from, 1)) * WIDTH;
  const y = (value: number) =>
    MARGIN + (1 - (value - low) / (high - low)) * (HEIGHT - 2 * MARGIN);
  return points
    .map(
      (p, i) =>
        `${i === 0 ? 'M' : 'L'}${x(p.ts).toFixed(1)},${y(p.value).toFixed(1)}`,
    )
    .join(' ');
}

/** The x position of a time, or `undefined` outside the window. */
const markerX = (ts: number, from: number, to: number) =>
  ts < from || ts > to
    ? undefined
    : ((ts - from) / Math.max(to - from, 1)) * WIDTH;

/** A dashed vertical line at each x position, such as each watering. */
const Markers = ({ xs }: { xs: readonly number[] }) => (
  <>
    {xs.map((x) => (
      <Box
        component="line"
        key={x}
        x1={x}
        x2={x}
        y1={0}
        y2={HEIGHT}
        strokeDasharray="3 3"
        vectorEffect="non-scaling-stroke"
        sx={{ stroke: (theme) => theme.palette.text.secondary }}
      />
    ))}
  </>
);

const SVG_STYLE = {
  display: 'block',
  width: '100%',
  height: HEIGHT,
  color: 'primary.main',
};

const TOO_FEW = (
  <Typography variant="caption" color="text.secondary">
    Too few readings in this window to draw a line.
  </Typography>
);

/** The line itself, in the current colour, as thick at any card width. */
const Line = ({ d }: { d: string }) => (
  <path
    d={d}
    fill="none"
    stroke="currentColor"
    strokeWidth={2}
    strokeLinejoin="round"
    vectorEffect="non-scaling-stroke"
  />
);

/**
 * A line of one signal over a time window, in the theme's primary colour,
 * with a dashed line at each marked time. Knows nothing about DTaaS.
 */
function Sparkline({ points, from, to, markers = [], label }: SparklineProps) {
  const shown = points.filter((point) => point.ts >= from && point.ts <= to);
  if (shown.length < 2) return TOO_FEW;
  const xs = markers
    .map((ts) => markerX(ts, from, to))
    .filter((x): x is number => x !== undefined);
  return (
    <Box
      component="svg"
      role="img"
      aria-label={label}
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      preserveAspectRatio="none"
      sx={SVG_STYLE}
    >
      <Markers xs={xs} />
      <Line d={pathOf(shown, from, to)} />
    </Box>
  );
}

export default Sparkline;

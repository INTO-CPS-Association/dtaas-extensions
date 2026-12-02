/**
 * The readings of one signal over a time window: what a card of the soil page
 * summarises and draws. Framework-free, so the rules can be tested alone.
 */

import type { SignalSample } from '@into-cps-association/dtaas-extensions';

/** One numeric reading at a time in milliseconds. */
export interface Point {
  readonly ts: number;
  readonly value: number;
}

/** The latest reading of a window, with its lowest and highest values. */
export interface Summary {
  readonly latest: Point;
  readonly min: number;
  readonly max: number;
  readonly count: number;
  /** The sum of the values, such as the water of every watering. */
  readonly total: number;
}

/**
 * A sensor counts as quiet when its last reading is older than this many of
 * its own typical intervals, so the rule follows each sensor's rate instead
 * of one fixed time for all of them.
 */
export const QUIET_INTERVALS = 3;

/** The numeric samples of a series, oldest first. */
export const pointsOf = (samples: readonly SignalSample[]): Point[] =>
  samples
    .filter(
      (sample): sample is SignalSample & { value: number } =>
        typeof sample.value === 'number' && Number.isFinite(sample.value),
    )
    .map(({ ts, value }) => ({ ts, value }))
    .sort((a, b) => a.ts - b.ts);

/** The summary of `points`, or `undefined` when there are none. */
export function summarise(points: readonly Point[]): Summary | undefined {
  if (points.length === 0) return undefined;
  const values = points.map((point) => point.value);
  return {
    latest: points[points.length - 1],
    min: Math.min(...values),
    max: Math.max(...values),
    count: points.length,
    total: values.reduce((sum, value) => sum + value, 0),
  };
}

/** The median time between readings, or `undefined` with fewer than three. */
export function typicalInterval(points: readonly Point[]): number | undefined {
  if (points.length < 3) return undefined;
  const gaps = points
    .slice(1)
    .map((point, i) => point.ts - points[i].ts)
    .sort((a, b) => a - b);
  return gaps[Math.floor(gaps.length / 2)];
}

/** Whether the sensor has missed several of its own readings by time `t`. */
export function isQuiet(points: readonly Point[], t: number): boolean {
  const interval = typicalInterval(points);
  const latest = points[points.length - 1];
  if (interval === undefined || latest === undefined) return false;
  return t - latest.ts > QUIET_INTERVALS * Math.max(interval, 1);
}

/** The wavelength of a light band quantity in nanometres, such as 415. */
export function wavelengthOf(quantity: string): number | undefined {
  const match = /^light_level_(?:infrared_)?(\d+)nm$/.exec(quantity);
  return match ? Number(match[1]) : undefined;
}

const UNITS: readonly [number, string][] = [
  [24 * 60 * 60 * 1000, 'd'],
  [60 * 60 * 1000, 'h'],
  [60 * 1000, 'min'],
  [1000, 's'],
];

/** A duration in its largest whole unit, such as `3 h` or `12 s`. */
export function formatAge(ms: number): string {
  const age = Math.max(0, ms);
  const [size, unit] = UNITS.find(([length]) => age >= length) ?? UNITS[3];
  return `${Math.floor(age / size)} ${unit}`;
}

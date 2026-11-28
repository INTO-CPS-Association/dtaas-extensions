import type { HostServices } from '@into-cps-association/dtaas-extensions';
import {
  displayOf,
  formatAge,
  formatReading,
  formatTime,
  isQuiet,
  MEASURED,
  QUANTITIES,
  summarise,
  toDisplay,
  unitOf,
  type Point,
  type SoilSignal,
} from '../../core';
import ReadingCard from '../../react/ReadingCard';
import Sparkline from '../../react/Sparkline';
import type { Contents } from './contents';
import type { Series } from './useSeries';

/** What every card of the page reads: the twin, the window and its readings. */
export interface View {
  readonly host: HostServices;
  readonly contents: Contents;
  /** The playhead, the end of the window. */
  readonly t: number;
  /** The start of the window. */
  readonly from: number;
  /** The window in words, such as `24 h`. */
  readonly windowLabel: string;
  readonly series: Series;
}

export type Signal = Pick<SoilSignal, 'signalPath' | 'quantity' | 'deviceId'>;

export const labelOf = (quantity: string): string =>
  QUANTITIES[quantity]?.label ?? quantity;

/** The latest reading at the playhead and the channel it was read on. */
export function latestOf(view: View, signal: Signal) {
  const channel = view.contents.channelOf(signal.signalPath);
  const sampled = view.host.signals.valueAt(signal.signalPath, channel, view.t);
  const note = channel === MEASURED ? undefined : `(${channel})`;
  return { sampled, note };
}

/** The readings of a signal inside the window. */
export const windowOf = (view: View, signalPath: string): Point[] =>
  (view.series.get(signalPath) ?? []).filter(
    (point) => point.ts >= view.from && point.ts <= view.t,
  );

/** The lowest and highest reading of the window, in words. */
function rangeLine(view: View, points: readonly Point[], unit?: string) {
  const summary = summarise(points);
  if (!summary) return [`No readings in the last ${view.windowLabel}`];
  const low = formatReading(summary.min, unit);
  const high = formatReading(summary.max, unit);
  return [`Last ${view.windowLabel}: ${low} to ${high}`];
}

interface SignalCardProps {
  readonly view: View;
  readonly signal: Signal;
  readonly subtitle?: string;
  /** Times to mark on the chart, such as the waterings of the profile. */
  readonly markers?: readonly number[];
}

/** How old the reading is, or how long the sensor has been quiet. */
function ageText(view: View, ts: number | undefined, quiet: boolean) {
  if (ts === undefined) return undefined;
  const age = formatAge(view.t - ts);
  return quiet ? `No reading for ${age}` : `Updated ${age} ago`;
}

/** The card's reading, age and range for a signal. */
function readingProps(view: View, signal: Signal, points: readonly Point[]) {
  const unit = unitOf(signal.quantity);
  const { sampled, note } = latestOf(view, signal);
  const quiet = sampled !== undefined && isQuiet(points, view.t);
  return {
    shown: displayOf(sampled?.value, unit),
    note,
    quiet,
    age: ageText(view, sampled?.ts, quiet),
    details: rangeLine(view, points, unit),
  };
}

/** The chart of a signal's window, in the unit its card shows. */
function chartOf(
  view: View,
  signal: Signal,
  points: readonly Point[],
  markers?: readonly number[],
) {
  const unit = unitOf(signal.quantity);
  return (
    <Sparkline
      points={points.map(({ ts, value }) => ({
        ts,
        value: toDisplay(value, unit),
      }))}
      from={view.from}
      to={view.t}
      markers={markers}
      label={`${labelOf(signal.quantity)} over the last ${view.windowLabel}`}
    />
  );
}

/** A card with the latest reading of a signal and a chart of its window. */
export function SignalCard({
  view,
  signal,
  subtitle,
  markers,
}: SignalCardProps) {
  const points = windowOf(view, signal.signalPath);
  return (
    <ReadingCard
      title={labelOf(signal.quantity)}
      subtitle={subtitle}
      device={signal.deviceId}
      {...readingProps(view, signal, points)}
    >
      {chartOf(view, signal, points, markers)}
    </ReadingCard>
  );
}

/** How many events the window holds and how much they add up to. */
function eventLine(view: View, points: readonly Point[], unit?: string) {
  const summary = summarise(points);
  if (!summary) return [`None in the last ${view.windowLabel}`];
  const total = formatReading(summary.total, unit);
  return [`${summary.count} in the last ${view.windowLabel}, ${total} in all`];
}

/** A card with the last event of a profile, such as its last watering. */
export function EventCard({ view, signal }: Omit<SignalCardProps, 'markers'>) {
  const unit = unitOf(signal.quantity);
  const { sampled, note } = latestOf(view, signal);
  const points = windowOf(view, signal.signalPath);
  return (
    <ReadingCard
      title={labelOf(signal.quantity)}
      subtitle={sampled && `Last at ${formatTime(sampled.ts)}`}
      shown={displayOf(sampled?.value, unit)}
      note={note}
      age={sampled && `${formatAge(view.t - sampled.ts)} ago`}
      details={eventLine(view, points, unit)}
      device={signal.deviceId}
    />
  );
}

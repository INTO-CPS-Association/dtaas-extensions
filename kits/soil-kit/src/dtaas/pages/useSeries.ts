import { useEffect, useRef, useState } from 'react';
import {
  CHANNELS,
  type HostServices,
} from '@into-cps-association/dtaas-extensions';
import { pointsOf, type Point } from '../../core';
import { keyOf, pathsOn, type ReadingSource } from './contents';

export type Series = ReadonlyMap<string, Point[]>;

/**
 * The longest wait between a new reading and the charts showing it. A burst
 * of readings, such as a replay, then redraws the page a few times a second
 * instead of once per reading.
 */
export const REDRAW_MS = 500;

/** Every signal's numeric readings between `from` and `to`, by path. */
async function readSeries(
  host: HostServices,
  key: string,
  from: number,
  to: number,
): Promise<Map<string, Point[]>> {
  const reads = CHANNELS.map((channel) => pathsOn(key, channel))
    .map((paths, i) => ({ paths, channel: CHANNELS[i] }))
    .filter(({ paths }) => paths.length > 0)
    .map(({ paths, channel }) => host.signals.range(paths, channel, from, to));
  const samples = (await Promise.all(reads)).flat();
  const series = new Map<string, Point[]>();
  new Set(samples.map((sample) => sample.signalPath)).forEach((path) =>
    series.set(
      path,
      pointsOf(samples.filter((sample) => sample.signalPath === path)),
    ),
  );
  return series;
}

/**
 * Call the latest `run` at most once every `ms` while `trigger` changes, so
 * a burst of changes leads to one call at the end of each pause.
 */
function useThrottled(run: () => void, trigger: string, ms: number) {
  const pending = useRef<ReturnType<typeof setTimeout>>(undefined);
  const latest = useRef(run);
  latest.current = run;
  useEffect(() => {
    if (pending.current !== undefined) return;
    pending.current = setTimeout(() => {
      pending.current = undefined;
      latest.current();
    }, ms);
  }, [trigger, ms]);
  useEffect(
    () => () => {
      // Cleared and forgotten, so a remount in strict mode schedules again.
      clearTimeout(pending.current);
      pending.current = undefined;
    },
    [],
  );
}

/**
 * The readings of `sources` in the window of `windowMs` before the playhead,
 * read again at most every `REDRAW_MS` while `version` changes.
 */
export default function useSeries(
  host: HostServices,
  sources: readonly ReadingSource[],
  windowMs: number,
  version: number,
): Series {
  const [series, setSeries] = useState<Series>(new Map());
  const key = keyOf(sources);
  const read = () => {
    const to = host.signals.playhead.get();
    readSeries(host, key, to - windowMs, to)
      .then(setSeries)
      .catch((error: Error) =>
        host.logger.warn(
          'The soil readings of the window were not read.',
          error,
        ),
      );
  };
  useThrottled(read, `${key}\n${windowMs}\n${version}`, REDRAW_MS);
  return series;
}

import { useEffect, useReducer } from 'react';
import {
  CHANNELS,
  type Channel,
  type HostServices,
} from '@into-cps-association/dtaas-extensions';
import { keyOf, pathsOn, type ReadingSource } from './contents';

export type { ReadingSource } from './contents';

/** Subscribe to `paths` on `channel` and read the window before the playhead. */
function follow(
  host: HostServices,
  paths: string[],
  channel: Channel,
  windowMs: number,
  bump: () => void,
) {
  const { signals } = host;
  const now = signals.playhead.get();
  signals
    .range(paths, channel, now - windowMs, now)
    .then(bump)
    .catch((error: Error) =>
      host.logger.warn('The stored soil readings were not read.', error),
    );
  return signals.subscribe(paths, channel, bump);
}

/**
 * Keep the readings of `sources` coming: subscribe to them, each on its own
 * channel, so the host streams them. Read the window before the playhead
 * once, so a sensor shows its stored readings before a new one arrives.
 * Returns a number that changes with every reading, for the page to read
 * the values again.
 */
export default function useReadings(
  host: HostServices,
  sources: readonly ReadingSource[],
  windowMs: number,
): number {
  const [version, bump] = useReducer((n: number) => n + 1, 0);
  // The list is rebuilt on every render, so the effect keys on its content.
  const key = keyOf(sources);
  useEffect(() => {
    const stops = CHANNELS.map((channel) => ({
      channel,
      paths: pathsOn(key, channel),
    }))
      .filter(({ paths }) => paths.length > 0)
      .map(({ channel, paths }) =>
        follow(host, paths, channel, windowMs, bump),
      );
    return () => stops.forEach((stop) => stop());
  }, [host, key, windowMs]);
  return version;
}

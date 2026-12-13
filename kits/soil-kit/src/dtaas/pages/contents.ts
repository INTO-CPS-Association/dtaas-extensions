import type { Channel } from '@into-cps-association/dtaas-extensions';
import { MEASURED, type SoilSensor, type SoilSignal } from '../../core';
import type { SoilTwin } from './useSoilTwin';

type Groups<T> = ReadonlyMap<string, T[]>;

/** The parts of a ready twin the page shows. */
export interface Contents {
  readonly profiles: Groups<SoilSensor>;
  readonly events: Groups<SoilSignal>;
  readonly sites: Groups<SoilSignal>;
  readonly channelOf: (signalPath: string) => Channel;
}

/** A signal and the channel its transport declares. */
export interface ReadingSource {
  readonly signalPath: string;
  readonly channel: Channel;
}

const EMPTY: Contents = {
  profiles: new Map(),
  events: new Map(),
  sites: new Map(),
  // The channel of each signal is `measured` until the twin is read.
  channelOf: () => MEASURED,
};

export const contentsOf = (twin: SoilTwin): Contents =>
  twin.status === 'ready' ? twin : EMPTY;

/** Every profile with a sensor or an event, by name in order. */
export const profileNames = ({ profiles, events }: Contents): string[] =>
  [...new Set([...profiles.keys(), ...events.keys()])].sort((a, b) =>
    a.localeCompare(b),
  );

/** What the page says instead of the readings, when there are none. */
export function statusOf(twin: SoilTwin): string | undefined {
  if (twin.status === 'loading') return 'Reading the soil twin.';
  if (twin.status === 'missing') {
    return `No visualisation.json in ${twin.path}.`;
  }
  if (twin.status === 'failed') return twin.message;
  const anchored = twin.profiles.size + twin.events.size + twin.sites.size;
  return anchored === 0 ? `${twin.name} has no soil anchors.` : undefined;
}

/** Every signal of the twin, on the channel its transport declares. */
export const sourcesOf = (contents: Contents): ReadingSource[] =>
  [contents.profiles, contents.events, contents.sites]
    .flatMap((groups) => [...groups.values()].flat())
    .map(({ signalPath }) => ({
      signalPath,
      channel: contents.channelOf(signalPath),
    }));

/** One line per source, so an effect can key on the list's content. */
export const keyOf = (sources: readonly ReadingSource[]): string =>
  sources
    .map(({ channel, signalPath }) => `${channel} ${signalPath}`)
    .join('\n');

/** The paths of a key that arrive on `channel`. */
export const pathsOn = (key: string, channel: Channel): string[] =>
  key
    .split('\n')
    .filter((line) => line.startsWith(`${channel} `))
    .map((line) => line.slice(channel.length + 1));

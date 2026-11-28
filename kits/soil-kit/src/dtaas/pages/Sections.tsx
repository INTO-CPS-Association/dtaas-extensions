import type { ReactNode } from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import {
  displayOf,
  formatAge,
  formatDepth,
  unitOf,
  wavelengthOf,
} from '../../core';
import ReadingCard from '../../react/ReadingCard';
import SpectrumChart, { type Band } from '../../react/SpectrumChart';
import {
  EventCard,
  latestOf,
  SignalCard,
  windowOf,
  type Signal,
  type View,
} from './SignalCards';

// Cards of at least this width, as many as fit, one column on a phone.
const GRID = {
  display: 'grid',
  gap: 2,
  gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 260px), 1fr))',
};

/** An id for a heading: letters, digits and dashes only. */
const headingId = (title: string) =>
  `soil-${title.replaceAll(/[^A-Za-z0-9]+/g, '-')}`;

function Section({ title, children }: { title: string; children: ReactNode }) {
  const id = headingId(title);
  return (
    <Box component="section" aria-labelledby={id} sx={{ mt: 3 }}>
      <Typography id={id} variant="h6" component="h2" sx={{ mb: 1.5 }}>
        {title}
      </Typography>
      <Box sx={GRID}>{children}</Box>
    </Box>
  );
}

/** Each event of a profile, marked on the chart of each of its sensors. */
const markersOf = (view: View, events: readonly Signal[]): number[] =>
  events.flatMap((event) =>
    windowOf(view, event.signalPath).map((point) => point.ts),
  );

interface ProfileProps {
  readonly view: View;
  readonly profile: string;
}

/** The sensors of a profile downwards, then its events, such as watering. */
export function ProfileSection({ view, profile }: ProfileProps) {
  const sensors = view.contents.profiles.get(profile) ?? [];
  const events = view.contents.events.get(profile) ?? [];
  const markers = markersOf(view, events);
  const sensorCard = (sensor: (typeof sensors)[number]) => (
    <SignalCard
      key={sensor.signalPath}
      view={view}
      signal={sensor}
      subtitle={formatDepth(sensor)}
      markers={markers}
    />
  );
  return (
    <Section title={`Profile ${profile}`}>
      {sensors.map(sensorCard)}
      {events.map((event) => (
        <EventCard key={event.signalPath} view={view} signal={event} />
      ))}
    </Section>
  );
}

/** The band of each light signal at the playhead. */
function bandsOf(view: View, signals: readonly Signal[]): Band[] {
  return signals.map((signal) => {
    const { sampled } = latestOf(view, signal);
    const value =
      typeof sampled?.value === 'number' ? sampled.value : undefined;
    return { nm: wavelengthOf(signal.quantity) ?? 0, value };
  });
}

/** The age of the newest band, as the card's age. */
function newestAge(view: View, signals: readonly Signal[]): string | undefined {
  const times = signals
    .map((signal) => latestOf(view, signal).sampled?.ts)
    .filter((ts): ts is number => ts !== undefined);
  return times.length
    ? `Updated ${formatAge(view.t - Math.max(...times))} ago`
    : undefined;
}

interface LightProps {
  readonly view: View;
  readonly signals: readonly Signal[];
}

/** One card with the light of every band of the site's spectral sensor. */
function SpectrumCard({ view, signals }: LightProps) {
  const unit = displayOf(0, unitOf(signals[0].quantity))?.unit ?? '';
  const devices = [...new Set(signals.map((signal) => signal.deviceId))];
  return (
    <Box sx={{ gridColumn: { xs: 'auto', md: 'span 2' } }}>
      <ReadingCard
        title="Light spectrum"
        subtitle={`${signals.length} bands, from violet to infrared`}
        showValue={false}
        age={newestAge(view, signals)}
        device={devices.join(', ')}
      >
        <SpectrumChart bands={bandsOf(view, signals)} unit={unit} />
      </ReadingCard>
    </Box>
  );
}

/** The readings of a site, with its light bands together in one spectrum. */
export function SiteSection({ view, site }: { view: View; site: string }) {
  const signals = view.contents.sites.get(site) ?? [];
  const isLight = (signal: Signal) =>
    wavelengthOf(signal.quantity) !== undefined;
  const light = signals.filter(isLight);
  return (
    <Section title={`Site ${site}`}>
      {signals
        .filter((signal) => !isLight(signal))
        .map((signal) => (
          <SignalCard key={signal.signalPath} view={view} signal={signal} />
        ))}
      {light.length > 0 && <SpectrumCard view={view} signals={light} />}
    </Section>
  );
}

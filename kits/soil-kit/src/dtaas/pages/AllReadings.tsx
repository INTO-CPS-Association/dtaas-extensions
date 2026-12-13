import Accordion from '@mui/material/Accordion';
import AccordionDetails from '@mui/material/AccordionDetails';
import AccordionSummary from '@mui/material/AccordionSummary';
import Typography from '@mui/material/Typography';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import {
  formatDepth,
  formatReading,
  formatTime,
  unitOf,
  withChannel,
} from '../../core';
import ReadingTable, { type ReadingRow } from '../../react/ReadingTable';
import { profileNames } from './contents';
import { labelOf, type Signal, type View } from './SignalCards';

const EVENT = 'Event';

/** A reading at the playhead, with the time of an event and its channel. */
function readingOf(view: View, signal: Signal, event: boolean) {
  const channel = view.contents.channelOf(signal.signalPath);
  const sampled = view.host.signals.valueAt(signal.signalPath, channel, view.t);
  if (sampled === undefined) return formatReading(undefined);
  const value = formatReading(sampled.value, unitOf(signal.quantity));
  const reading = event ? `${value} at ${formatTime(sampled.ts)}` : value;
  return withChannel(reading, channel);
}

/** One row of a table: a signal, what it is and its reading. */
const rowOf = (view: View, signal: Signal, depth?: string): ReadingRow => ({
  key: signal.signalPath,
  depth,
  quantity: labelOf(signal.quantity),
  device: signal.deviceId,
  reading: readingOf(view, signal, depth === EVENT),
});

/** The rows of a profile: its sensors downwards, then its events. */
const profileRows = (view: View, profile: string): ReadingRow[] => [
  ...(view.contents.profiles.get(profile) ?? []).map((sensor) =>
    rowOf(view, sensor, formatDepth(sensor)),
  ),
  ...(view.contents.events.get(profile) ?? []).map((event) =>
    rowOf(view, event, EVENT),
  ),
];

/** A table for each profile, then one for each site. */
const tablesOf = (view: View) => [
  ...profileNames(view.contents).map((profile) => (
    <ReadingTable
      key={`profile ${profile}`}
      title={`Profile ${profile}`}
      rows={profileRows(view, profile)}
    />
  )),
  ...[...view.contents.sites].map(([site, signals]) => (
    <ReadingTable
      key={`site ${site}`}
      title={`Site ${site}`}
      rows={signals.map((signal) => rowOf(view, signal))}
    />
  )),
];

/**
 * Every signal's reading at the playhead in tables, with the exact value and
 * the full device id, folded away under the cards until it is opened.
 */
function AllReadings({ view }: { view: View }) {
  return (
    <Accordion variant="outlined" disableGutters sx={{ mt: 3 }}>
      <AccordionSummary expandIcon={<ExpandMoreIcon />}>
        <Typography variant="subtitle1" component="h2">
          All Readings
        </Typography>
      </AccordionSummary>
      <AccordionDetails>{tablesOf(view)}</AccordionDetails>
    </Accordion>
  );
}

export default AllReadings;

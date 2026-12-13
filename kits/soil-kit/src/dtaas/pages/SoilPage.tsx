import { useState } from 'react';
import { useHost } from '@into-cps-association/dtaas-extensions';
import Chip from '@mui/material/Chip';
import Stack from '@mui/material/Stack';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import CheckCircleOutlinedIcon from '@mui/icons-material/CheckCircleOutlined';
import CloudOffOutlinedIcon from '@mui/icons-material/CloudOffOutlined';
import SyncIcon from '@mui/icons-material/Sync';
import configSchema from '../config';
import AllReadings from './AllReadings';
import {
  contentsOf,
  profileNames,
  sourcesOf,
  statusOf,
  type ReadingSource,
} from './contents';
import { ProfileSection, SiteSection } from './Sections';
import type { View } from './SignalCards';
import useReadings from './useReadings';
import useSeries from './useSeries';
import useSoilTwin, { type SoilTwin } from './useSoilTwin';

const HOUR_MS = 60 * 60 * 1000;

/** The windows a person can choose, in hours. The first one is the default. */
const WINDOWS_H = [24, 6, 1] as const;

/** The state of the transports, in words and with an icon, not colour alone. */
const CONNECTION = {
  live: { label: 'Live', color: 'success', icon: <CheckCircleOutlinedIcon /> },
  connecting: { label: 'Connecting', color: 'default', icon: <SyncIcon /> },
  down: {
    label: 'No connection',
    color: 'error',
    icon: <CloudOffOutlinedIcon />,
  },
} as const;

interface ToolbarProps {
  readonly sources: readonly ReadingSource[];
  readonly hours: number;
  readonly onHours: (hours: number) => void;
}

/** The connection state of the twin's signals. */
function Connection({ sources }: Pick<ToolbarProps, 'sources'>) {
  const host = useHost();
  const paths = sources.map((source) => source.signalPath);
  const { label, color, icon } = CONNECTION[host.signals.connection.use(paths)];
  return (
    <Chip
      label={label}
      color={color}
      icon={icon}
      variant="outlined"
      size="small"
    />
  );
}

/** The choice of time window, in hours. */
const WindowChoice = ({ hours, onHours }: Omit<ToolbarProps, 'sources'>) => (
  <ToggleButtonGroup
    exclusive
    size="small"
    value={hours}
    aria-label="Time window"
    onChange={(_event, next: number | null) => next !== null && onHours(next)}
  >
    {WINDOWS_H.map((h) => (
      <ToggleButton key={h} value={h} aria-label={`Last ${h} h`}>
        {h} h
      </ToggleButton>
    ))}
  </ToggleButtonGroup>
);

/** The connection of the twin's signals and the choice of time window. */
const Toolbar = ({ sources, hours, onHours }: ToolbarProps) => (
  <Stack
    direction="row"
    spacing={2}
    sx={{ alignItems: 'center', flexWrap: 'wrap', rowGap: 1 }}
  >
    <Connection sources={sources} />
    <WindowChoice hours={hours} onHours={onHours} />
  </Stack>
);

/** The page's description: what the twin is, once it is read. */
const descriptionOf = (twin: SoilTwin) =>
  twin.status === 'ready'
    ? `${twin.name}: the latest readings of each soil profile and of the site around it`
    : 'The profiles and sites of the soil twin';

/** The twin, its signals and their readings in the chosen window. */
function useSoilView(hours: number) {
  const host = useHost();
  const state = useSoilTwin(host, host.config(configSchema).twin);
  const contents = contentsOf(state);
  const sources = sourcesOf(contents);
  const windowMs = hours * HOUR_MS;
  const version = useReadings(host, sources, windowMs);
  const series = useSeries(host, sources, windowMs, version);
  const t = host.signals.playhead.use();
  const windowLabel = `${hours} h`;
  const view: View = {
    host,
    contents,
    t,
    from: t - windowMs,
    windowLabel,
    series,
  };
  return { state, sources, view };
}

/**
 * The soil twin at the playhead: a card for each sensor with its latest
 * reading and a chart of the chosen window, the waterings marked on the
 * charts of their profile, the light of the site as a spectrum, and every
 * reading in tables below.
 */
function SoilPage() {
  const { Page } = useHost().ui;
  const [hours, setHours] = useState<number>(WINDOWS_H[0]);
  const { state, sources, view } = useSoilView(hours);
  const status = statusOf(state);
  return (
    <Page title="Soil" description={descriptionOf(state)}>
      <Toolbar sources={sources} hours={hours} onHours={setHours} />
      {status && <p role="status">{status}</p>}
      {profileNames(view.contents).map((profile) => (
        <ProfileSection key={profile} view={view} profile={profile} />
      ))}
      {[...view.contents.sites.keys()].map((site) => (
        <SiteSection key={site} view={view} site={site} />
      ))}
      {!status && <AllReadings view={view} />}
    </Page>
  );
}

export default SoilPage;

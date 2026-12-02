import type { ReactNode } from 'react';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import ReportProblemOutlinedIcon from '@mui/icons-material/ReportProblemOutlined';
import type { Shown } from '../core';

export interface ReadingCardProps {
  readonly title: string;
  /** Where the reading is taken, such as a depth range. */
  readonly subtitle?: string;
  /** The reading, or `undefined` when there is none yet. */
  readonly shown?: Shown;
  /** False for a card whose chart is the reading, such as a spectrum. */
  readonly showValue?: boolean;
  /** A note beside the number, such as the channel when it is not measured. */
  readonly note?: string;
  /** How old the reading is, such as `Updated 12 s ago`. */
  readonly age?: string;
  /** Whether the sensor has stopped reporting at its usual rate. */
  readonly quiet?: boolean;
  /** Lines under the chart, such as the range of the window. */
  readonly details?: readonly string[];
  readonly device: string;
  /** The chart of the window. */
  readonly children?: ReactNode;
}

/** The number in large type and its unit beside it. */
const Value = ({ shown, note }: Pick<ReadingCardProps, 'shown' | 'note'>) => (
  <Stack
    direction="row"
    spacing={0.75}
    sx={{ alignItems: 'baseline', flexWrap: 'wrap' }}
  >
    <Typography
      component="span"
      variant="h4"
      sx={{ fontVariantNumeric: 'tabular-nums' }}
    >
      {shown?.number ?? '–'}
    </Typography>
    <Typography component="span" variant="body1" color="text.secondary">
      {shown ? shown.unit : 'no reading'}
    </Typography>
    {note && (
      <Typography component="span" variant="body2" color="text.secondary">
        {note}
      </Typography>
    )}
  </Stack>
);

/** How old the reading is, with a warning icon when the sensor is quiet. */
const Age = ({ age, quiet }: Pick<ReadingCardProps, 'age' | 'quiet'>) =>
  age === undefined ? null : (
    <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
      {quiet && (
        <ReportProblemOutlinedIcon fontSize="inherit" color="warning" />
      )}
      <Typography
        variant="caption"
        color={quiet ? 'text.primary' : 'text.secondary'}
      >
        {age}
      </Typography>
    </Stack>
  );

/** The title of the card and where the reading is taken. */
const Heading = ({
  title,
  subtitle,
}: Pick<ReadingCardProps, 'title' | 'subtitle'>) => (
  <div>
    <Typography variant="subtitle1" component="h3">
      {title}
    </Typography>
    {subtitle && (
      <Typography variant="body2" color="text.secondary">
        {subtitle}
      </Typography>
    )}
  </div>
);

/** The lines under the chart and the device, in small type. */
const Footer = ({
  details = [],
  device,
}: Pick<ReadingCardProps, 'details' | 'device'>) => (
  <>
    {details.map((line) => (
      <Typography key={line} variant="caption" color="text.secondary">
        {line}
      </Typography>
    ))}
    <Typography
      variant="caption"
      color="text.secondary"
      sx={{ fontFamily: 'monospace', overflowWrap: 'anywhere' }}
    >
      {device}
    </Typography>
  </>
);

const CONTENT = { p: 2, '&:last-child': { pb: 2 } };

/**
 * One signal: its latest reading, how old it is, a chart of the window and
 * the device it comes from. Knows nothing about DTaaS.
 */
function ReadingCard(props: ReadingCardProps) {
  const { title, showValue = true } = props;
  return (
    <Card variant="outlined" component="article" aria-label={title}>
      {/* The padding is set here, so the card does not depend on the host theme's. */}
      <CardContent sx={CONTENT}>
        <Stack spacing={1}>
          <Heading title={title} subtitle={props.subtitle} />
          {showValue && <Value shown={props.shown} note={props.note} />}
          <Age age={props.age} quiet={props.quiet} />
          {props.children}
          <Footer details={props.details} device={props.device} />
        </Stack>
      </CardContent>
    </Card>
  );
}

export default ReadingCard;

import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';

/** The reading of one light band. */
export interface Band {
  /** The wavelength in nanometres. */
  readonly nm: number;
  /** The reading, or `undefined` when the band has none yet. */
  readonly value?: number;
}

interface SpectrumChartProps {
  readonly bands: readonly Band[];
  /** The unit of the readings, for the screen-reader summary. */
  readonly unit: string;
}

const BAR_HEIGHT = 120;
// The visible spectrum the sensor's bands fall in. Longer waves are infrared.
const VIOLET_NM = 400;
const RED_NM = 700;

/**
 * The colour a wavelength looks like: the hue runs from violet to red across
 * the visible spectrum. Infrared is not visible, so it is drawn in grey.
 */
export function bandColour(nm: number): string | undefined {
  if (nm > RED_NM) return undefined;
  const share = Math.min(
    Math.max((nm - VIOLET_NM) / (RED_NM - VIOLET_NM), 0),
    1,
  );
  return `hsl(${Math.round(270 * (1 - share))} 70% 50%)`;
}

/** The height of a bar as a share of the highest, at least visible when read. */
const heightOf = (band: Band, highest: number): string =>
  band.value === undefined
    ? '0%'
    : `${Math.max((band.value / highest) * 100, 1)}%`;

const caption = (text: string | number) => (
  <Typography variant="caption" component="div" noWrap>
    {text}
  </Typography>
);

/** One bar with its value above it and its wavelength below it. */
function Bar({ band, highest }: { band: Band; highest: number }) {
  const fill = {
    width: '100%',
    height: heightOf(band, highest),
    bgcolor: bandColour(band.nm) ?? 'text.disabled',
    borderRadius: '4px 4px 0 0',
  };
  return (
    <Box sx={{ flex: 1, minWidth: 0, textAlign: 'center' }}>
      {caption(band.value === undefined ? '–' : Math.round(band.value))}
      <Box
        sx={{
          height: BAR_HEIGHT,
          display: 'flex',
          alignItems: 'flex-end',
          px: '2px',
        }}
      >
        <Box sx={fill} />
      </Box>
      {caption(band.nm > RED_NM ? `IR ${band.nm}` : band.nm)}
    </Box>
  );
}

/** The bands in words, for a screen reader. */
const summaryOf = (bands: readonly Band[]): string =>
  bands
    .map(
      (band) =>
        `${band.nm} nm ${band.value === undefined ? 'no reading' : Math.round(band.value)}`,
    )
    .join(', ');

/**
 * The light of each band of a spectral sensor, from violet to infrared, as
 * bars on one scale. Knows nothing about DTaaS.
 */
function SpectrumChart({ bands, unit }: SpectrumChartProps) {
  const sorted = [...bands].sort((a, b) => a.nm - b.nm);
  const highest = Math.max(1, ...sorted.map((band) => band.value ?? 0));
  return (
    <Box
      role="img"
      aria-label={`Light by wavelength, in ${unit}: ${summaryOf(sorted)}`}
    >
      <Box sx={{ display: 'flex', alignItems: 'stretch' }} aria-hidden>
        {sorted.map((band) => (
          <Bar key={band.nm} band={band} highest={highest} />
        ))}
      </Box>
      <Typography
        variant="caption"
        color="text.secondary"
        component="div"
        sx={{ mt: 0.5 }}
      >
        Wavelength in nm
      </Typography>
    </Box>
  );
}

export default SpectrumChart;

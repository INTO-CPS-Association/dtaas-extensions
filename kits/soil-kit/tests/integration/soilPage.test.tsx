import { act, fireEvent, screen, within } from '@testing-library/react';
import {
  fakeHostServices,
  renderWithHost,
} from '@into-cps-association/dtaas-extensions/testing';
import type { VisualisationAsset } from '@into-cps-association/dtaas-extensions';
import SoilPage from '../../src/dtaas/pages/SoilPage';
import {
  AIR,
  env,
  exampleAsset,
  hostWithTwin,
  lightBand,
  measured,
  MOISTURE,
  WATERING,
} from './soilFixture';

const T = Date.UTC(2026, 9, 15, 13);
const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;

/** Readings every ten minutes from `first` to `last` minutes before T. */
const everyTenMinutes = (
  path: string,
  first: number,
  last: number,
  value: (i: number) => number,
) =>
  Array.from({ length: (first - last) / 10 + 1 }, (_, i) =>
    measured(path, T - (first - 10 * i) * MINUTE, value(i)),
  );

/** The page at T, with `samples` stored, once the first window is read. */
async function openAt(...samples: ReturnType<typeof measured>[]) {
  const host = await hostWithTwin();
  host.signals.emit(...samples);
  host.signals.playhead.set(T);
  renderWithHost(<SoilPage />, { host });
  await screen.findByRole('heading', { name: 'Profile Monstera' });
  return host;
}

const card = (name: string) => screen.getByRole('article', { name });

describe('the soil page', () => {
  it('shows each sensor with its latest reading, its age, its range and a chart', async () => {
    await openAt(
      ...everyTenMinutes(MOISTURE, 30, 10, (i) => [0.3, 0.28, 0.25][i]),
    );
    const moisture = card('Volumetric water content');
    expect(within(moisture).getByText('25.0')).toBeInTheDocument();
    expect(within(moisture).getByText('%')).toBeInTheDocument();
    expect(within(moisture).getByText('0.00 to 0.10 m')).toBeInTheDocument();
    expect(
      within(moisture).getByText('Updated 10 min ago'),
    ).toBeInTheDocument();
    expect(
      await within(moisture).findByText('Last 24 h: 25.0 % to 30.0 %'),
    ).toBeInTheDocument();
    expect(
      within(moisture).getByRole('img', {
        name: 'Volumetric water content over the last 24 h',
      }),
    ).toBeInTheDocument();
    expect(
      within(moisture).getByText(
        'S-AUSoil-Greenhouse-hallway-01-Monstera-VWC-0001',
      ),
    ).toBeInTheDocument();
  });

  it('marks each watering on the charts of its profile and sums them', async () => {
    await openAt(
      ...everyTenMinutes(MOISTURE, 180, 10, () => 0.3),
      measured(WATERING, T - 2 * HOUR, 0.05),
      measured(WATERING, T - HOUR, 0.05),
    );
    const watering = card('Watering');
    expect(within(watering).getByText('50')).toBeInTheDocument();
    expect(within(watering).getByText('ml')).toBeInTheDocument();
    expect(
      within(watering).getByText('Last at 2026-10-15 12:00 UTC'),
    ).toBeInTheDocument();
    expect(within(watering).getByText('1 h ago')).toBeInTheDocument();
    expect(
      await within(watering).findByText('2 in the last 24 h, 100 ml in all'),
    ).toBeInTheDocument();
    const chart = within(card('Volumetric water content')).getByRole('img');
    expect(chart.querySelectorAll('line')).toHaveLength(2);
  });

  it('warns when a sensor has missed several of its readings', async () => {
    await openAt(...everyTenMinutes(MOISTURE, 300, 120, () => 0.3));
    const moisture = card('Volumetric water content');
    expect(
      await within(moisture).findByText('No reading for 2 h'),
    ).toBeInTheDocument();
  });

  it('draws the light of the site as one spectrum', async () => {
    await openAt(
      measured(lightBand('415nm'), T - MINUTE, 1549),
      measured(lightBand('680nm'), T - MINUTE, 23257),
      measured(lightBand('infrared_910nm'), T - MINUTE, 1791),
    );
    const spectrum = card('Light spectrum');
    expect(
      within(spectrum).getByRole('img', {
        name: /^Light by wavelength, in photons\/s: 415 nm 1549, 445 nm no reading, .* 680 nm 23257, 910 nm 1791$/,
      }),
    ).toBeInTheDocument();
    expect(within(spectrum).getByText('IR 910')).toBeInTheDocument();
    expect(within(spectrum).getByText('Updated 1 min ago')).toBeInTheDocument();
  });

  it('reads the window a person chooses', async () => {
    await openAt(...everyTenMinutes(AIR, 180, 90, (i) => 20 + i));
    const air = card('Air temperature');
    expect(
      await within(air).findByText('Last 24 h: 20.0 °C to 29.0 °C'),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Last 1 h' }));
    expect(
      await within(air).findByText('No readings in the last 1 h'),
    ).toBeInTheDocument();
    // The latest reading stays, whatever the window.
    expect(within(air).getByText('29.0')).toBeInTheDocument();
  });

  it('names the state of the connection in words', async () => {
    const host = await openAt();
    expect(screen.getByText('Live')).toBeInTheDocument();
    act(() => host.signals.setConnection('down'));
    expect(screen.getByText('No connection')).toBeInTheDocument();
  });

  it('lists every reading in tables under All Readings', async () => {
    await openAt(
      measured(MOISTURE, 2000, 0.25),
      measured(WATERING, Date.UTC(2026, 9, 15, 12, 55), 0.05),
      measured(AIR, 1000, 24.59),
    );
    fireEvent.click(screen.getByRole('button', { name: 'All Readings' }));
    // A header and four rows for the profile, a header and eleven for the site.
    expect(await screen.findAllByRole('row')).toHaveLength(17);
    expect(
      screen.getByText('50 ml at 2026-10-15 12:55 UTC'),
    ).toBeInTheDocument();
    expect(screen.getByText('24.6 °C')).toBeInTheDocument();
    expect(screen.getAllByText('no reading')).toHaveLength(12 + 3);
  });

  it('shows a reading that arrives while it is open', async () => {
    const host = await hostWithTwin();
    host.signals.playhead.follow(true);
    renderWithHost(<SoilPage />, { host });
    await screen.findByRole('heading', { name: 'Profile Monstera' });
    act(() => host.signals.emit(measured(MOISTURE, Date.now() - 1000, 0.2)));
    expect(
      within(card('Volumetric water content')).getByText('20.0'),
    ).toBeInTheDocument();
  });

  it('names a channel other than measured beside the reading', async () => {
    const transports = exampleAsset().transports.map((transport) => ({
      ...transport,
      channel: 'simulated' as const,
    }));
    const simulated: VisualisationAsset = { ...exampleAsset(), transports };
    const host = await hostWithTwin(simulated);
    host.signals.emit(measured(MOISTURE, 1000, 0.9), {
      ...measured(MOISTURE, 1000, 0.312),
      channel: 'simulated',
    });
    host.signals.playhead.set(1500);
    renderWithHost(<SoilPage />, { host });
    await screen.findByRole('heading', { name: 'Profile Monstera' });
    const moisture = card('Volumetric water content');
    expect(within(moisture).getByText('31.2')).toBeInTheDocument();
    expect(within(moisture).getByText('(simulated)')).toBeInTheDocument();
    expect(screen.queryByText('90.0')).not.toBeInTheDocument();
  });

  it('says so when the twin has no visualisation', async () => {
    const host = fakeHostServices({ extensionId: 'soil', env });
    renderWithHost(<SoilPage />, { host });
    expect(await screen.findByRole('status')).toHaveTextContent(
      'No visualisation.json in digital_twins/hallway_plant.',
    );
  });

  it('says so when the twin has no soil anchors', async () => {
    await hostWithTwin({ ...exampleAsset(), anchors: [] }).then((host) =>
      renderWithHost(<SoilPage />, { host }),
    );
    expect(await screen.findByRole('status')).toHaveTextContent(
      'has no soil anchors.',
    );
  });

  it('reports a twin it cannot read', async () => {
    const host = fakeHostServices({ extensionId: 'soil', env });
    jest.spyOn(host.viz, 'load').mockRejectedValue(new Error('Forbidden'));
    renderWithHost(<SoilPage />, { host });
    expect(await screen.findByRole('status')).toHaveTextContent('Forbidden');
  });
});

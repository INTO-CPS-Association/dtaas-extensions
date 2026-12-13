import { fakeHostServices } from '@into-cps-association/dtaas-extensions/testing';
import type { VisualisationAsset } from '@into-cps-association/dtaas-extensions';
import { parseVisualisationAsset } from '@into-cps-association/dtaas-extensions/schema';
import { twinSummary } from '../../src/dtaas/pages/useSoilTwin';
import example from '../../examples/visualisation.json';

export const env = { REACT_APP_EXT_SOIL_TWIN: 'hallway_plant' };
export const asset = parseVisualisationAsset(example);

export function exampleAsset(): VisualisationAsset {
  if (!asset.success) throw new Error('The example is not a valid asset');
  return asset.data;
}

const PREFIX = 'AUSoil/Greenhouse/hallway/01';
const PROBE = `${PREFIX}/Monstera/S/S-AUSoil-Greenhouse-hallway-01-Monstera-VWC-0001`;
const SPECTRUM = `${PREFIX}/Site/S/S-AUSoil-Greenhouse-hallway-01-Site-SPC-0001`;

export const MOISTURE = `${PROBE}/soil_moisture`;
export const WATERING = `${PREFIX}/Monstera/S/S-AUSoil-Greenhouse-hallway-01-Monstera-WAT-0001/watering`;
export const AIR = `${PREFIX}/Site/S/S-AUSoil-Greenhouse-hallway-01-Site-TRH-0001/air_temperature`;
export const lightBand = (band: string) => `${SPECTRUM}/light_level_${band}`;

/** A sample of the example twin on the measured channel. */
export const measured = (signalPath: string, ts: number, value: number) => ({
  twinId: 'soil',
  signalPath,
  channel: 'measured' as const,
  ts,
  value,
});

/** A host whose library holds the example visualisation of the soil twin. */
export async function hostWithTwin(twin: VisualisationAsset = exampleAsset()) {
  const host = fakeHostServices({ extensionId: 'soil', env });
  await host.viz.save(twinSummary(host, 'hallway_plant'), twin);
  return host;
}

import {
  checkConformance,
  fakeHostServices,
} from '@into-cps-association/dtaas-extensions/testing';
import { validateExtension } from '@into-cps-association/dtaas-extensions';
import extension from '../../src/dtaas';
import { asset, env, MOISTURE } from './soilFixture';

describe('soil-kit', () => {
  it('has a valid example visualisation', () => {
    expect(asset.success).toBe(true);
  });

  it('passes static validation', () => {
    expect(validateExtension(extension)).toEqual({ valid: true, errors: [] });
  });

  it('passes the conformance harness', async () => {
    const host = fakeHostServices({ extensionId: 'soil', env });
    await expect(checkConformance(extension, { host })).resolves.toEqual({
      passed: true,
      errors: [],
    });
    expect(host.recorded.logs).toContainEqual({
      level: 'info',
      args: ['soil-kit ready'],
    });
  });

  it('fails conformance without the twin it shows', async () => {
    const report = await checkConformance(extension);
    expect(report.errors[0]).toMatch(
      /^setup\(\) failed: Invalid configuration for extension "soil"/,
    );
  });

  it('claims twins of the soil domain only', async () => {
    const detect = extension.visualisation?.detect;
    const twin = (domain?: string) => ({
      name: 't',
      path: 'p',
      files: [],
      domain,
    });
    expect(await detect?.(twin('soil'))).toBe(true);
    expect(await detect?.(twin('bim'))).toBe(false);
    expect(await detect?.(twin())).toBe(false);
  });

  it('checks the reference of each of its anchor kinds', () => {
    const kinds = extension.visualisation?.anchorKinds ?? [];
    expect(kinds.map((kind) => kind.kind)).toEqual([
      'soil-depth',
      'soil-event',
      'soil-site',
    ]);
    const [, event, site] = kinds;
    expect(event.validateRef?.('Monstera')).toBe(true);
    expect(site.validateRef?.('Greenhouse')).toBe(true);
    expect(site.validateRef?.('Green house')).toBe(false);
    expect(event.validateRef?.('')).toBe(false);
  });

  it('resolves soil-depth anchors on its own substrate only', () => {
    const [kind] = extension.visualisation?.anchorKinds ?? [];
    const anchor = {
      signalPath: MOISTURE,
      kind: 'soil-depth',
      ref: 'Monstera/0.00-0.10',
    };
    type Adapter = Parameters<typeof kind.resolve>[1];
    const resolve = jest.fn(() => null);
    const profile = { id: 'soil-profile', resolve } as unknown as Adapter;
    expect(kind.validateRef?.('P03/0.20-0.40')).toBe(true);
    expect(kind.validateRef?.('P03/0.40-0.20')).toBe(false);
    kind.resolve(anchor, profile);
    expect(resolve).toHaveBeenCalledWith(anchor);
    const image = { id: 'image' } as Adapter;
    expect(kind.resolve(anchor, image)).toBeNull();
  });

  it('offers colour presets for its substrate', () => {
    const presets = extension.visualisation?.presets ?? [];
    expect(presets.map((p) => [p.id, p.substrate])).toEqual([
      ['soil.moisture', 'soil-profile'],
      ['soil.temperature', 'soil-profile'],
    ]);
  });
});

import {
  displayOf,
  formatAge,
  isQuiet,
  pointsOf,
  summarise,
  toDisplay,
  typicalInterval,
  wavelengthOf,
} from '../../src/core';

const sample = (ts: number, value: unknown) =>
  ({
    twinId: 'soil',
    signalPath: 'p',
    channel: 'measured',
    ts,
    value,
  }) as never;

const MINUTE = 60 * 1000;
const tenMinutes = (count: number) =>
  Array.from({ length: count }, (_, i) => ({ ts: i * 10 * MINUTE, value: i }));

describe('a series of readings', () => {
  it('keeps the numeric readings, oldest first', () => {
    expect(
      pointsOf([
        sample(3, 0.2),
        sample(1, 'wet'),
        sample(2, Number.NaN),
        sample(0, 0.1),
      ]),
    ).toEqual([
      { ts: 0, value: 0.1 },
      { ts: 3, value: 0.2 },
    ]);
  });

  it('summarises the latest, lowest, highest and total reading', () => {
    expect(summarise([])).toBeUndefined();
    expect(
      summarise([
        { ts: 1, value: 0.05 },
        { ts: 2, value: 0.02 },
        { ts: 3, value: 0.04 },
      ]),
    ).toEqual({
      latest: { ts: 3, value: 0.04 },
      min: 0.02,
      max: 0.05,
      count: 3,
      total: expect.closeTo(0.11, 10),
    });
  });

  it('takes the median gap as the typical interval', () => {
    expect(typicalInterval(tenMinutes(2))).toBeUndefined();
    const points = [...tenMinutes(4), { ts: 200 * MINUTE, value: 0 }];
    expect(typicalInterval(points)).toBe(10 * MINUTE);
  });

  it('calls a sensor quiet after three of its own intervals without a reading', () => {
    const points = tenMinutes(6);
    const last = 50 * MINUTE;
    expect(isQuiet(points, last + 30 * MINUTE)).toBe(false);
    expect(isQuiet(points, last + 31 * MINUTE)).toBe(true);
    expect(isQuiet(points.slice(0, 2), last + 1000 * MINUTE)).toBe(false);
  });

  it('reads the wavelength of a light band', () => {
    expect(wavelengthOf('light_level_415nm')).toBe(415);
    expect(wavelengthOf('light_level_infrared_910nm')).toBe(910);
    expect(wavelengthOf('air_temperature')).toBeUndefined();
  });

  it.each([
    [0, '0 s'],
    [12_400, '12 s'],
    [5 * MINUTE + 1, '5 min'],
    [3 * 60 * MINUTE, '3 h'],
    [50 * 60 * MINUTE, '2 d'],
    [-5, '0 s'],
  ])('writes an age of %p ms as %p', (ms, text) => {
    expect(formatAge(ms)).toBe(text);
  });
});

describe('a reading on a card', () => {
  it('splits the number from its display unit', () => {
    expect(displayOf(0.234, '/')).toEqual({ number: '23.4', unit: '%' });
    expect(displayOf(0.05, 'l')).toEqual({ number: '50', unit: 'ml' });
    expect(displayOf(3, 'm/s')).toEqual({ number: '3', unit: 'm/s' });
    expect(displayOf('wet', '/')).toBeUndefined();
  });

  it('scales a value to its display unit for a chart', () => {
    expect(toDisplay(0.25, '/')).toBe(25);
    expect(toDisplay(-33_000, 'Pa')).toBe(-33);
    expect(toDisplay(7, undefined)).toBe(7);
  });
});

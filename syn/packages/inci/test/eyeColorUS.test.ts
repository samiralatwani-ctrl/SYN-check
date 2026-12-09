import { describe, expect, it } from 'vitest';
import { screenEyeColorUS, type EyeColorEvidence } from '../src/eyeColorUS';

const confirmed = { confirmed: true, eyeArea: true, colorFunction: true };

describe('FDA eye-area color additives', () => {
  it.each([
    ['Henna', '73.2190'], ['Guaiazulene', '73.2180'], ['GUAI AZULENE', '73.2180'],
    ['D&C Blue No. 4', '74.2104'], ['D&C Brown No. 1', '74.2151'],
    ['FD&C Green No. 3', '74.2203'], ['D&C Green No. 6', '74.2206'],
    ['D&C Orange No. 4', '74.2254'], ['D&C Red No. 6', '74.2306'],
    ['D&C Red No. 7', '74.2307'], ['D&C Violet No. 2', '74.2602'],
    ['FD&C Yellow No. 6', '74.2706'], ['  d&c   red no. 7  ', '74.2307'],
  ])('matches %s to the applicable section', (name, section) => {
    expect(screenEyeColorUS(name, confirmed)).toMatchObject({
      status: 'violation',
      reference: '21 CFR ' + section,
    });
  });

  it.each(['FD&C Blue No. 4', 'D&C Red No. 60', 'Ext. D&C Violet No. 2', 'Henna extract', 'Silver', 'constructor'])(
    'does not adjudicate a different identity: %s',
    name => expect(screenEyeColorUS(name, confirmed)).toBeUndefined(),
  );

  it.each([{ confirmed: false }, { colorFunction: false }, { colorFunction: undefined }, { eyeArea: undefined }])(
    'requires confirmed identity, area and function: %o',
    evidence => expect(screenEyeColorUS('D&C Red No. 6', { ...confirmed, ...evidence })?.status).toBe('gap'),
  );

  it.each<Partial<EyeColorEvidence>>([
    { concentrationPct: 4.001 }, { viscosityPaSAtNormalConditions: 119.9 },
    { viscosityPaSAtNormalConditions: 180.1 }, { minimumAge: 15 },
    { applicationSeconds: 61 }, { professionalOnly: false }, { eyebrowOrLashDye: false },
    { immediateRemoval: false }, { distributedToConsumers: true }, { directConsumerSale: true },
  ])('reports an established silver nitrate restriction breach: %o', evidence => {
    expect(screenEyeColorUS('Silver nitrate', { ...confirmed, ...evidence })?.status).toBe('violation');
  });

  it.each([
    {}, { concentrationPct: 4 }, { viscosityPaSAtNormalConditions: 120 },
    { viscosityPaSAtNormalConditions: 180 }, { minimumAge: 16 }, { applicationSeconds: 60 },
    { concentrationPct: NaN }, { concentrationPct: 101 }, { viscosityPaSAtNormalConditions: -1 },
    { viscousGel: false }, { viscousGel: true },
  ])('keeps an evidence gap for missing, invalid, or insufficient evidence: %o', evidence => {
    expect(screenEyeColorUS('Silver nitrate', { ...confirmed, ...evidence })?.status).toBe('gap');
  });

  it.each(['7761-88-8', 'silver (I) nitrate'])('recognizes verified identity %s', name => {
    expect(screenEyeColorUS(name, { ...confirmed, concentrationPct: 5 })).toMatchObject({
      status: 'violation', reference: '21 CFR 73.2550',
    });
  });
});

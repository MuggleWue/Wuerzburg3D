import { describe, expect, it } from 'vitest';
import { advanceHour, getDaylight, normalizeHour } from '../src/environment/daylight';

describe('daylight', () => {
  it('normalizes and advances simulated time', () => {
    expect(normalizeHour(-1)).toBe(23);
    expect(normalizeHour(25)).toBe(1);
    expect(advanceHour(23.5, 60, 4, true)).toBeCloseTo(3.5, 8);
    expect(advanceHour(12, 60, 4, false)).toBe(12);
  });

  it('has daylight at noon and darkness at midnight', () => {
    for (const season of ['spring', 'summer', 'autumn', 'winter'] as const) {
      expect(getDaylight(13, season).nightFactor).toBe(0);
      expect(getDaylight(0, season).nightFactor).toBe(1);
    }
  });

  it('produces longer summer days than winter days in Würzburg', () => {
    const summer = getDaylight(12, 'summer');
    const winter = getDaylight(12, 'winter');
    const summerLength = summer.sunset - summer.sunrise;
    const winterLength = winter.sunset - winter.sunrise;
    expect(summerLength).toBeGreaterThan(15);
    expect(winterLength).toBeLessThan(9);
    expect(summer.sunElevation).toBeGreaterThan(winter.sunElevation);
  });

  it('transitions smoothly around twilight', () => {
    const summer = getDaylight(12, 'summer');
    const twilight = getDaylight(summer.sunset, 'summer');
    expect(twilight.nightFactor).toBeGreaterThan(0);
    expect(twilight.nightFactor).toBeLessThan(1);
  });
});

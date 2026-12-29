import { describe, expect, it } from 'vitest';
import { LANDMARKS } from '../src/data/landmarks';
import { WUERZBURG_BOUNDS } from '../src/config';

describe('landmark photo data', () => {
  it('provides three unique enterable landmarks inside Würzburg', () => {
    expect(LANDMARKS).toHaveLength(3);
    expect(new Set(LANDMARKS.map(landmark => landmark.id)).size).toBe(3);
    for (const landmark of LANDMARKS) {
      const [lng, lat] = landmark.location;
      expect(lng).toBeGreaterThan(WUERZBURG_BOUNDS[0][0]);
      expect(lng).toBeLessThan(WUERZBURG_BOUNDS[1][0]);
      expect(lat).toBeGreaterThan(WUERZBURG_BOUNDS[0][1]);
      expect(lat).toBeLessThan(WUERZBURG_BOUNDS[1][1]);
      expect(landmark.photos.length).toBeGreaterThanOrEqual(3);
    }
  });

  it('includes attribution and license links for every photo', () => {
    for (const photo of LANDMARKS.flatMap(landmark => landmark.photos)) {
      expect(photo.imageUrl).toMatch(/^https:\/\//);
      expect(photo.thumbnailUrl).toMatch(/^https:\/\//);
      expect(photo.sourceUrl).toContain('commons.wikimedia.org');
      expect(photo.author.length).toBeGreaterThan(2);
      expect(photo.license.length).toBeGreaterThan(2);
      expect(photo.licenseUrl).toMatch(/^https:\/\/creativecommons.org\//);
    }
  });

  it('offers the open 360-degree panorama only at Marienberg', () => {
    const panoramas = LANDMARKS.flatMap(landmark => landmark.photos.filter(photo => photo.panorama));
    expect(panoramas).toHaveLength(1);
    expect(panoramas[0].id).toBe('fortress-panorama');
    expect(panoramas[0].author).toBe('Simon Waldherr');
  });
});

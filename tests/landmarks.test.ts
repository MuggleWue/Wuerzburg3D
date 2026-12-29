import { describe, expect, it } from 'vitest';
import { LANDMARKS } from '../src/data/landmarks';
import { WUERZBURG_BOUNDS } from '../src/config';

describe('landmark photo and interior data', () => {
  it('provides eleven unique sights with five walkable and six exterior-only offers', () => {
    expect(LANDMARKS).toHaveLength(11);
    expect(new Set(LANDMARKS.map(landmark => landmark.id)).size).toBe(11);
    expect(LANDMARKS.filter(landmark => landmark.interiorStatus === 'walkable')).toHaveLength(5);
    expect(LANDMARKS.filter(landmark => landmark.interiorStatus === 'exterior-only')).toHaveLength(6);
    for (const landmark of LANDMARKS) {
      for (const [lng, lat] of [landmark.location, landmark.entrance]) {
        expect(lng).toBeGreaterThan(WUERZBURG_BOUNDS[0][0]);
        expect(lng).toBeLessThan(WUERZBURG_BOUNDS[1][0]);
        expect(lat).toBeGreaterThan(WUERZBURG_BOUNDS[0][1]);
        expect(lat).toBeLessThan(WUERZBURG_BOUNDS[1][1]);
      }
      expect(landmark.accessNote.length).toBeGreaterThan(20);
      expect(landmark.sources.length).toBeGreaterThan(0);
      if (landmark.interiorStatus === 'walkable') {
        expect(landmark.model).toBeDefined();
        expect(landmark.photos.length).toBeGreaterThanOrEqual(3);
      } else {
        expect(landmark.model).toBeUndefined();
        expect(landmark.coverPhoto).toBeDefined();
      }
    }
  });

  it('includes attribution and license links for every photo and cover', () => {
    const photos = [...new Map(LANDMARKS.flatMap(landmark => [
      ...landmark.photos,
      ...(landmark.coverPhoto ? [landmark.coverPhoto] : []),
    ]).map(photo => [photo.id, photo])).values()];
    for (const photo of photos) {
      expect(photo.imageUrl).toMatch(/^https:\/\//);
      expect(photo.thumbnailUrl).toMatch(/^https:\/\//);
      expect(photo.sourceUrl).toContain('commons.wikimedia.org');
      expect(photo.author.length).toBeGreaterThan(2);
      expect(photo.license.length).toBeGreaterThan(2);
      expect(photo.licenseUrl).toMatch(/^https:\/\//);
      expect(photo.licenseUrl).toMatch(/creativecommons\.org|commons\.wikimedia\.org/);
    }
  });

  it('offers a full 360-degree panorama only at Marienberg', () => {
    const panoramas = LANDMARKS.flatMap(landmark => landmark.photos.filter(photo => photo.panorama));
    expect(panoramas).toHaveLength(1);
    expect(panoramas[0].id).toBe('fortress-panorama');
    expect(panoramas[0].author).toBe('Simon Waldherr');
    const partial = LANDMARKS.find(landmark => landmark.id === 'kaeppele')?.photos.find(photo => photo.id === 'kaeppele-partial-panorama');
    expect(partial?.panorama).toBeUndefined();
    expect(partial?.title).toContain('Teilansicht');
  });

  it('links the Neumünster room tour to its metric historical plan', () => {
    const neumuenster = LANDMARKS.find(landmark => landmark.id === 'neumuenster');
    expect(neumuenster?.model).toBe('neumuenster');
    expect(neumuenster?.photos.some(photo => photo.id === 'neumuenster-plan' && photo.license === 'CC0 1.0')).toBe(true);
    expect(neumuenster?.sources.some(source => source.url.includes('WurzburgNeumuensterPlan.jpg'))).toBe(true);
  });
});

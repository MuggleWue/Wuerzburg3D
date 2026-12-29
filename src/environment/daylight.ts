import { clamp } from '../lib/geo';
import type { Season } from '../types';

export interface Daylight {
  sunElevation: number;
  daylight: number;
  nightFactor: number;
  sunrise: number;
  sunset: number;
}

const SEASON_DAY: Record<Season, number> = {
  spring: 80,
  summer: 172,
  autumn: 266,
  winter: 355,
};

export function normalizeHour(hour: number): number {
  return ((hour % 24) + 24) % 24;
}

export function advanceHour(hour: number, deltaSeconds: number, minutesPerSecond: number, autoCycle: boolean): number {
  if (!autoCycle) return normalizeHour(hour);
  return normalizeHour(hour + deltaSeconds * minutesPerSecond / 60);
}

function smoothstep(minimum: number, maximum: number, value: number): number {
  const fraction = clamp((value - minimum) / (maximum - minimum), 0, 1);
  return fraction * fraction * (3 - 2 * fraction);
}

export function getDaylight(hour: number, season: Season, latitude = 49.7913): Daylight {
  const day = SEASON_DAY[season];
  const declination = -23.44 * Math.cos(2 * Math.PI * (day + 10) / 365) * Math.PI / 180;
  const latitudeRadians = latitude * Math.PI / 180;
  const hourAngle = (normalizeHour(hour) - 12.5) * 15 * Math.PI / 180;
  const elevation = Math.asin(clamp(
    Math.sin(latitudeRadians) * Math.sin(declination) +
      Math.cos(latitudeRadians) * Math.cos(declination) * Math.cos(hourAngle),
    -1,
    1,
  )) * 180 / Math.PI;
  const cosineHourAngle = clamp(-Math.tan(latitudeRadians) * Math.tan(declination), -1, 1);
  const halfDay = Math.acos(cosineHourAngle) * 180 / Math.PI / 15;
  const daylight = smoothstep(-5, 9, elevation);
  return {
    sunElevation: elevation,
    daylight,
    nightFactor: 1 - daylight,
    sunrise: normalizeHour(12.5 - halfDay),
    sunset: normalizeHour(12.5 + halfDay),
  };
}

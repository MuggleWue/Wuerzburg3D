import { Map } from 'maplibre-gl';
import { clamp } from '../lib/geo';
import type { EnvironmentState, Season, Weather } from '../types';
import { advanceHour, getDaylight, normalizeHour } from './daylight';
import type { Daylight } from './daylight';

interface EnvironmentElements {
  canvas: HTMLCanvasElement;
  dayNightOverlay: HTMLElement;
  seasonOverlay: HTMLElement;
}

interface EnvironmentControllerOptions {
  elements: EnvironmentElements;
  onChange?: (state: EnvironmentState, daylight: Daylight) => void;
}

interface Particle {
  x: number;
  y: number;
  speed: number;
  size: number;
  phase: number;
}

interface Cloud {
  x: number;
  y: number;
  speed: number;
  size: number;
}

const SEASON_OVERLAYS: Record<Season, { color: string; opacity: number }> = {
  spring: { color: 'rgb(133, 190, 111)', opacity: 0.045 },
  summer: { color: 'rgb(242, 184, 107)', opacity: 0.025 },
  autumn: { color: 'rgb(190, 100, 43)', opacity: 0.1 },
  winter: { color: 'rgb(205, 225, 242)', opacity: 0.13 },
};

const WEATHER_SKY: Record<Weather, string> = {
  clear: '#a9c7d8',
  clouds: '#8799a5',
  rain: '#657984',
  snow: '#c4d2dc',
  fog: '#b5c0c2',
};

function randomGenerator(seed: number): () => number {
  let value = seed >>> 0;
  return () => {
    value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

function mixColor(day: string, night: string, amount: number): string {
  const parse = (hex: string): [number, number, number] => {
    const value = Number.parseInt(hex.slice(1), 16);
    return [value >> 16, value >> 8 & 0xff, value & 0xff];
  };
  const a = parse(day);
  const b = parse(night);
  const channels = a.map((channel, index) => Math.round(channel + (b[index] - channel) * clamp(amount, 0, 1)));
  return `rgb(${channels[0]}, ${channels[1]}, ${channels[2]})`;
}

export class EnvironmentController {
  private state: EnvironmentState = {
    hour: 14,
    season: 'summer',
    weather: 'clear',
    autoCycle: true,
    minutesPerSecond: 4,
  };

  private readonly context: CanvasRenderingContext2D | null;
  private readonly random = randomGenerator(62464);
  private readonly particles: Particle[];
  private readonly clouds: Cloud[];
  private frame = 0;
  private running = false;
  private lastTime = 0;
  private lastApply = 0;
  private width = 1;
  private height = 1;

  constructor(private readonly map: Map, private readonly options: EnvironmentControllerOptions) {
    this.context = options.elements.canvas.getContext('2d');
    this.particles = Array.from({ length: 220 }, () => ({
      x: this.random(),
      y: this.random(),
      speed: 0.55 + this.random() * 0.9,
      size: 0.5 + this.random() * 2.2,
      phase: this.random() * Math.PI * 2,
    }));
    this.clouds = Array.from({ length: 10 }, () => ({
      x: this.random(),
      y: 0.04 + this.random() * 0.34,
      speed: 0.002 + this.random() * 0.004,
      size: 0.6 + this.random() * 1.2,
    }));
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.resize();
    window.addEventListener('resize', this.resize);
    this.apply();
    this.lastTime = performance.now();
    this.frame = requestAnimationFrame(this.tick);
  }

  pause(): void {
    this.running = false;
    if (this.frame) cancelAnimationFrame(this.frame);
    this.frame = 0;
  }

  resume(): void {
    if (this.running) return;
    this.running = true;
    this.lastTime = performance.now();
    this.frame = requestAnimationFrame(this.tick);
  }

  destroy(): void {
    this.pause();
    window.removeEventListener('resize', this.resize);
  }

  getState(): EnvironmentState {
    return { ...this.state };
  }

  setHour(hour: number): void {
    this.state.hour = normalizeHour(hour);
    this.apply();
  }

  setSeason(season: Season): void {
    this.state.season = season;
    this.apply();
  }

  setWeather(weather: Weather): void {
    this.state.weather = weather;
    this.apply();
  }

  setAutoCycle(autoCycle: boolean): void {
    this.state.autoCycle = autoCycle;
    this.apply();
  }

  setMinutesPerSecond(minutesPerSecond: number): void {
    this.state.minutesPerSecond = clamp(minutesPerSecond, 1, 60);
    this.apply();
  }

  private readonly resize = (): void => {
    const canvas = this.options.elements.canvas;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    this.width = Math.max(1, window.innerWidth);
    this.height = Math.max(1, window.innerHeight);
    canvas.width = Math.round(this.width * ratio);
    canvas.height = Math.round(this.height * ratio);
    canvas.style.width = `${this.width}px`;
    canvas.style.height = `${this.height}px`;
    this.context?.setTransform(ratio, 0, 0, ratio, 0, 0);
  };

  private readonly tick = (time: number): void => {
    if (!this.running) return;
    const delta = Math.min((time - this.lastTime) / 1000, 0.5);
    this.lastTime = time;
    this.state.hour = advanceHour(this.state.hour, delta, this.state.minutesPerSecond, this.state.autoCycle);
    if (time - this.lastApply >= 200) {
      this.apply();
      this.lastApply = time;
    }
    this.drawWeather(time, delta);
    this.frame = requestAnimationFrame(this.tick);
  };

  private apply(): void {
    const daylight = getDaylight(this.state.hour, this.state.season);
    const { dayNightOverlay, seasonOverlay } = this.options.elements;
    dayNightOverlay.style.opacity = String(daylight.nightFactor * 0.64);
    const season = SEASON_OVERLAYS[this.state.season];
    seasonOverlay.style.backgroundColor = season.color;
    seasonOverlay.style.opacity = String(season.opacity);

    const sky = mixColor(WEATHER_SKY[this.state.weather], '#07111f', daylight.nightFactor * 0.94);
    const layers = this.map.getStyle()?.layers ?? [];
    for (const layer of layers) {
      if (layer.type === 'background' && this.map.getLayer(layer.id)) {
        this.map.setPaintProperty(layer.id, 'background-color', sky);
      }
    }
    if (this.map.getLayer('building-3d')) {
      this.map.setPaintProperty('building-3d', 'fill-extrusion-color', mixColor('#c9b99d', '#26364b', daylight.nightFactor * 0.82));
    }
    this.options.onChange?.(this.getState(), daylight);
  }

  private drawWeather(time: number, delta: number): void {
    const context = this.context;
    if (!context) return;
    context.clearRect(0, 0, this.width, this.height);
    const weather = this.state.weather;
    if (weather === 'clear') return;

    if (weather === 'clouds' || weather === 'rain' || weather === 'snow') {
      const cloudAlpha = weather === 'clouds' ? 0.17 : weather === 'rain' ? 0.13 : 0.09;
      context.fillStyle = `rgba(225, 232, 236, ${cloudAlpha})`;
      for (const cloud of this.clouds) {
        cloud.x = (cloud.x + cloud.speed * delta) % 1.25;
        const x = (cloud.x - 0.1) * this.width;
        const y = cloud.y * this.height;
        const size = cloud.size * Math.max(55, this.width / 14);
        context.beginPath();
        context.ellipse(x, y, size, size * 0.22, 0, 0, Math.PI * 2);
        context.ellipse(x + size * 0.45, y + 4, size * 0.65, size * 0.18, 0, 0, Math.PI * 2);
        context.fill();
      }
    }

    if (weather === 'rain') {
      context.strokeStyle = 'rgba(190, 220, 242, 0.42)';
      context.lineWidth = 1;
      context.beginPath();
      for (const drop of this.particles.slice(0, 170)) {
        const speed = 620 + drop.speed * 520;
        drop.y += speed * delta / this.height;
        drop.x += 0.08 * delta;
        if (drop.y > 1.05) { drop.y = -0.05; drop.x = this.random(); }
        if (drop.x > 1) drop.x -= 1;
        const x = drop.x * this.width;
        const y = drop.y * this.height;
        context.moveTo(x, y);
        context.lineTo(x - 5, y + 15 + drop.size * 4);
      }
      context.stroke();
    }

    if (weather === 'snow') {
      context.fillStyle = 'rgba(255, 255, 255, 0.82)';
      for (const flake of this.particles.slice(0, 150)) {
        flake.y += (22 + flake.speed * 42) * delta / this.height;
        if (flake.y > 1.02) { flake.y = -0.02; flake.x = this.random(); }
        const x = (flake.x + Math.sin(time / 1400 + flake.phase) * 0.012) * this.width;
        const y = flake.y * this.height;
        context.beginPath();
        context.arc(x, y, flake.size, 0, Math.PI * 2);
        context.fill();
      }
    }

    if (weather === 'fog') {
      const gradient = context.createLinearGradient(0, 0, 0, this.height);
      gradient.addColorStop(0, 'rgba(205, 216, 220, 0.13)');
      gradient.addColorStop(0.55, 'rgba(205, 216, 220, 0.24)');
      gradient.addColorStop(1, 'rgba(205, 216, 220, 0.38)');
      context.fillStyle = gradient;
      context.fillRect(0, 0, this.width, this.height);
      context.fillStyle = 'rgba(225, 232, 234, 0.07)';
      for (let index = 0; index < 7; index += 1) {
        const x = ((index * 0.19 + time / 25000) % 1.3 - 0.15) * this.width;
        const y = this.height * (0.42 + index % 3 * 0.17);
        context.beginPath();
        context.ellipse(x, y, this.width * 0.28, 55 + index % 2 * 25, 0, 0, Math.PI * 2);
        context.fill();
      }
    }
  }
}

import { defineConfig } from '@playwright/test';

const proxyUrl = process.env.PLAYWRIGHT_PROXY ? new URL(process.env.PLAYWRIGHT_PROXY) : null;
const proxy = proxyUrl ? {
  server: `${proxyUrl.protocol}//${proxyUrl.host}`,
  ...(proxyUrl.username ? { username: decodeURIComponent(proxyUrl.username) } : {}),
  ...(proxyUrl.password ? { password: decodeURIComponent(proxyUrl.password) } : {}),
  bypass: '127.0.0.1,localhost',
} : undefined;

export default defineConfig({
  testDir: './e2e',
  timeout: 240000,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:5173',
    headless: true,
    viewport: { width: 1440, height: 1000 },
    ignoreHTTPSErrors: true,
    proxy,
    launchOptions: {
      args: ['--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'],
    },
  },
  webServer: {
    command: 'node node_modules/vite/bin/vite.js --host 127.0.0.1',
    url: 'http://127.0.0.1:5173',
    reuseExistingServer: !process.env.CI,
    timeout: 30000,
  },
});

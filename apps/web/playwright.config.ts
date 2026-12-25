import { defineConfig } from '@playwright/test';

const url = 'http://localhost:5173';

// The tests open the built site.
export default defineConfig({
  testDir: './e2e',
  // One at a time: the physics uses most of the cores.
  workers: 1,
  timeout: 120_000,
  use: { baseURL: url, acceptDownloads: true, timezoneId: 'Asia/Bangkok' },
  webServer: { command: 'pnpm build && pnpm preview', url },
});

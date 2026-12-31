import { defineConfig, devices } from '@playwright/test';

const url = 'http://127.0.0.1:4321/VagaAqui/';

/**
 * Testes no navegador contra o build da demonstração (`npm run build:demo`), servido como no GitHub Pages.
 * Usa o Chromium do Playwright; para usar um navegador já instalado, defina PW_CHANNEL (ex.: msedge, chrome).
 */
export default defineConfig({
  testDir: 'e2e',
  forbidOnly: !!process.env['CI'],
  retries: process.env['CI'] ? 1 : 0,
  reporter: process.env['CI'] ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: { baseURL: url, channel: process.env['PW_CHANNEL'], locale: 'pt-BR', trace: 'retain-on-failure' },
  projects: [
    { name: 'computador', use: { ...devices['Desktop Chrome'], channel: process.env['PW_CHANNEL'] } },
    { name: 'celular', use: { ...devices['Pixel 7'], channel: process.env['PW_CHANNEL'] } },
  ],
  webServer: { command: 'node e2e/pages-server.mjs', url, reuseExistingServer: !process.env['CI'] },
});

import { Page, expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  // Sem depender (nem sobrecarregar) o OpenStreetMap durante os testes.
  await page.route('https://tile.openstreetmap.org/**', (route) => route.abort());
});

async function enterAs(page: Page, account: 'Candidata de exemplo' | 'Empresa de exemplo') {
  await page.goto('entrar');
  await page.getByRole('button', { name: account }).click();
  await expect(page).toHaveURL(account.startsWith('Candidata') ? /\/candidato$/ : /\/empresa$/);
}

async function signOut(page: Page) {
  await page.getByRole('button', { name: 'Menu da conta' }).click();
  await page.getByRole('menuitem', { name: 'Sair' }).click();
  await expect(page.getByRole('link', { name: 'Entrar' })).toBeVisible();
}

test('busca vagas perto de um bairro e abre a vaga no painel', async ({ page }) => {
  await page.goto('');
  await page.getByPlaceholder('Endereço, bairro ou cidade').fill('Trindade');
  await page.getByRole('button', { name: 'Buscar vagas perto' }).click();

  await expect(page).toHaveURL(/\/VagaAqui\/mapa\?/);
  const firstJob = page.locator('va-job-card').first();
  await expect(firstJob).toBeVisible();
  const title = firstJob.getByRole('link');
  // Aberto em nova aba, o link precisa manter a pasta do GitHub Pages.
  await expect(title).toHaveAttribute('href', /^\/VagaAqui\/vagas\/\d+$/);

  const name = await title.innerText();
  await title.click();
  await expect(page.locator('va-job-panel').getByRole('heading', { name, level: 1 })).toBeVisible();
});

test('candidatura completa: candidata se candidata, empresa chama e candidata acompanha', async ({ page }) => {
  await enterAs(page, 'Candidata de exemplo');
  await page.goto('vagas?palavra=confeiteiro');
  await page.getByRole('link', { name: 'Confeiteiro(a)' }).first().click();
  await expect(page).toHaveURL(/\/vagas\/\d+$/);
  const jobUrl = page.url();
  await page.getByRole('button', { name: 'Candidatar-me' }).first().click();
  await expect(page.getByRole('button', { name: 'Candidatar-me' })).toHaveCount(0);
  await signOut(page);

  await enterAs(page, 'Empresa de exemplo');
  await page.goto(`empresa/vagas/${/\d+$/.exec(jobUrl)![0]}/candidaturas`);
  await page.getByRole('link', { name: /Ana Beatriz/ }).first().click();
  await page.getByRole('button', { name: 'Chamar para o processo seletivo' }).click();
  await expect(page.getByText('Em processo seletivo').first()).toBeVisible();
  await signOut(page);

  await enterAs(page, 'Candidata de exemplo');
  await page.goto('candidato/candidaturas');
  const application = page.locator('article, li, mat-card').filter({ hasText: 'Confeiteiro(a)' }).first();
  await expect(application).toContainText('Em processo seletivo');
});

test('link direto para uma vaga funciona e os dados podem ser restaurados', async ({ page }) => {
  const response = await page.goto('vagas/1');
  expect(response!.status()).toBe(404); // comportamento do GitHub Pages: o 404.html abre o site
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByText('a API é simulada')).toBeVisible();

  await page.getByRole('button', { name: 'Restaurar dados de exemplo' }).click();
  await expect(page).toHaveURL(/\/VagaAqui\/$/);
  await expect(page.locator('va-job-card').first()).toBeVisible();
});

test('o selo de demonstração aparece em todas as telas e explica as limitações', async ({ page }, testInfo) => {
  if (testInfo.project.name === 'celular') {
    await page.setViewportSize({ width: 360, height: 740 }); // celular estreito: o caso mais apertado
  }
  const badge = page.getByRole('button', { name: 'Demonstração: ver limitações' });
  const check = async (path: string) => {
    await page.goto(path);
    await expect(badge, path).toBeInViewport({ ratio: 1 });
    // No topo de verdade: nada pode cobrir o selo nem empurrar a página para o lado.
    await badge.click({ trial: true });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), path).toBeLessThanOrEqual(0);
  };

  if (testInfo.project.name === 'computador') {
    // Larguras intermediárias: os textos do cabeçalho não podem quebrar em duas linhas.
    for (const width of [768, 1024, 1280, 1440]) {
      await page.setViewportSize({ width, height: 720 });
      for (const path of ['', 'mapa']) {
        await check(path);
        const heights = await page
          .locator('.header__nav a, .header__actions a, .header__demo')
          .evaluateAll((items) => items.map((item) => item.getBoundingClientRect().height));
        expect(Math.max(...heights), `${path} em ${width}px`).toBeLessThanOrEqual(44);
      }
    }
  }

  for (const path of ['', 'vagas', 'vagas/1', 'entrar', 'cadastro', 'mapa?lat=-27.5893&lng=-48.5197&raio=5&vaga=4']) {
    await check(path);
  }
  await enterAs(page, 'Empresa de exemplo');
  for (const path of ['empresa', 'empresa/vagas/nova', 'mapa']) {
    await check(path);
  }
  await page.goto('');
  await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
  await expect(badge).toBeInViewport({ ratio: 1 });

  await badge.click();
  const dialog = page.getByRole('dialog', { name: 'Esta é uma demonstração' });
  await expect(dialog).toContainText('Sem servidor.');
  await dialog.getByRole('button', { name: 'Entendi' }).click();
  await expect(dialog).toBeHidden();
});

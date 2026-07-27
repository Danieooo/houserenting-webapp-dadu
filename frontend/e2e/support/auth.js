import { expect } from '@playwright/test';

export function getE2ECredentials(env = process.env) {
  const email = env.E2E_EMAIL?.trim();
  const password = env.E2E_PASSWORD?.trim();

  if (!email) {
    throw new Error('E2E_EMAIL is required to run authenticated Playwright tests');
  }
  if (!password) {
    throw new Error('E2E_PASSWORD is required to run authenticated Playwright tests');
  }

  return { email, password };
}

export async function login(page) {
  const { email, password } = getE2ECredentials();

  await page.goto('/login');
  await page.fill('[data-testid="login-email"]', email);
  await page.fill('[data-testid="login-password"]', password);
  await page.click('[data-testid="login-submit"]');
  await expect(page).toHaveURL(/.*dashboard/);
}

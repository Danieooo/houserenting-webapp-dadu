import { test, expect } from '@playwright/test';

test('does not expose login credentials on the entry page', async ({ page }) => {
  await page.goto('/login');

  await expect(page.getByTestId('login-email')).toHaveValue('');
  await expect(page.getByTestId('login-email')).not.toHaveAttribute('placeholder');
  await expect(page.getByTestId('login-password')).toHaveValue('');
  await expect(page.getByText('Tài khoản trải nghiệm')).toHaveCount(0);
});

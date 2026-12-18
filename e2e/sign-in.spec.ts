import { expect, test } from '@playwright/test';

test.describe('session', () => {
  test('an anonymous visitor lands on the sign-in screen', async ({ page }) => {
    await page.goto('/buscar');

    await expect(page.getByRole('heading', { name: 'Entrar a Raya' })).toBeVisible();
    await expect(page.getByLabel('Correo')).toBeVisible();
    await expect(page.getByLabel('Contraseña')).toBeVisible();
  });

  test('the form asks for the missing fields in Spanish', async ({ page }) => {
    await page.goto('/entrar');
    await page.getByRole('button', { name: 'Entrar' }).click();

    await expect(page.getByText('Escribe tu correo.')).toBeVisible();
    await expect(page.getByText('Escribe tu contraseña.')).toBeVisible();
  });
});

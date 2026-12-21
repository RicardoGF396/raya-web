import { expect, test } from '@playwright/test';

test.describe('session', () => {
  test('an anonymous visitor lands on the sign-in screen', async ({ page }) => {
    // Any protected route will do; this one is where a signed-in session lands.
    await page.goto('/asistencia');

    await expect(page).toHaveURL(/\/entrar$/);
    await expect(page.getByRole('heading', { name: 'Iniciar sesión' })).toBeVisible();
    await expect(page.getByLabel('Correo', { exact: true })).toBeVisible();
    // Exact, because the reveal button is labelled "Mostrar contraseña" and would match too.
    await expect(page.getByLabel('Contraseña', { exact: true })).toBeVisible();
  });

  test('the form asks for the missing fields in Spanish', async ({ page }) => {
    await page.goto('/entrar');
    await page.getByRole('button', { name: 'Iniciar sesión' }).click();

    await expect(page.getByText('Escribe tu correo.')).toBeVisible();
    await expect(page.getByText('Escribe tu contraseña.')).toBeVisible();
  });

  test('the password can be shown and hidden again', async ({ page }) => {
    await page.goto('/entrar');
    const password = page.getByLabel('Contraseña', { exact: true });

    await expect(password).toHaveAttribute('type', 'password');
    await page.getByRole('button', { name: 'Mostrar contraseña' }).click();
    await expect(password).toHaveAttribute('type', 'text');
    await page.getByRole('button', { name: 'Ocultar contraseña' }).click();
    await expect(password).toHaveAttribute('type', 'password');
  });
});

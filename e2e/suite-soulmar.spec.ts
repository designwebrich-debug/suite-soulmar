import { test, expect } from '@playwright/test';

const EMAIL = process.env.E2E_EMAIL || 'Soulmar.org@gmail.com';
const PASSWORD = process.env.E2E_PASSWORD || '';

test.describe('Suite Soulmar · Flujo crítico E2E', () => {
  test('login -> crear ficha -> aprobar -> programar -> exportar PDF', async ({ page }) => {
    test.skip(!PASSWORD, 'Define E2E_PASSWORD en el entorno para ejecutar pruebas autenticadas.');

    // 1. Login real con cookie httpOnly
    await page.goto('/');
    await expect(page.getByRole('heading', { name: /Suite Operativa Soulmar/i })).toBeVisible();
    await page.getByLabel(/Correo autorizado/i).fill(EMAIL);
    await page.getByLabel(/Contraseña/i).fill(PASSWORD);
    await page.getByRole('button', { name: /Ingresar a Suite Soulmar/i }).click();

    await expect(page.getByText(/Centro de Producción y Estrategia/i)).toBeVisible({
      timeout: 15_000,
    });

    // 2. Crear nueva ficha desde "Nueva idea"
    const uniqueTitle = `E2E Soulmar ${Date.now()}`;
    await page.getByRole('button', { name: /Nueva idea/i }).first().click();
    await page.getByPlaceholder(/Título de la pieza/i).fill(uniqueTitle);
    await page.getByRole('button', { name: /Crear evento|Guardar/i }).click();

    // 3. Abrir ficha desde pestaña Fichas y avanzar etapas hasta Aprobada
    await page.getByRole('button', { name: /^Fichas$/i }).click();
    await page.getByText(uniqueTitle).first().click();
    await expect(page.getByDisplayValue(uniqueTitle)).toBeVisible();

    await page.getByRole('button', { name: /Pasar a Producción/i }).click();
    await page.getByRole('button', { name: /Enviar a Revisión/i }).click();
    await page.getByRole('button', { name: /Aprobar pieza/i }).click();
    await expect(page.getByText(/Pieza Aprobada para Salida/i)).toBeVisible();

    // 4. Programar entrega en canal Instagram
    await page.getByRole('button', { name: /Canales y Fechas/i }).click();
    const programarBtn = page.getByRole('button', { name: /Programar/i }).first();
    if (await programarBtn.isVisible()) {
      await programarBtn.click();
      await page.getByRole('button', { name: /Guardar programación/i }).click();
    }

    // 5. Ir a Publicaciones y exportar informe semanal en PDF
    await page.getByRole('button', { name: /Volver/i }).first().click();
    await page.getByRole('button', { name: /^Publicaciones$/i }).click();
    await page.getByRole('button', { name: /Descargar Informe|Exportar PDF/i }).first().click();

    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: /Descargar PDF|Generar informe/i }).first().click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/\.pdf$/i);

    // 6. Limpieza: eliminar la ficha sintética creada durante el E2E
    await page.getByRole('button', { name: /^Fichas$/i }).click();
    const card = page.locator('div', { hasText: uniqueTitle }).first();
    const deleteBtn = card.getByRole('button', { name: /Eliminar/i }).first();
    if (await deleteBtn.isVisible()) {
      await deleteBtn.click();
      await page.getByRole('alertdialog').getByRole('button', { name: /Eliminar/i }).click();
    }
  });
});

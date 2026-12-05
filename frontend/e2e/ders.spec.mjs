import { expect, test } from '@playwright/test';

test('program araması şehir ve puan türüyle daralır', async ({ page }) => {
  await page.goto('/ara');
  await page.getByRole('searchbox', { name: 'Bölüm, üniversite ya da şehir' }).fill('Bilgisayar Mühendisliği');
  await page.getByRole('group', { name: 'Puan türü' }).getByRole('button', { name: 'SAY' }).click();
  await page.locator('#f-il').click();
  await page.getByRole('option', { name: /^İstanbul/ }).click();

  await expect(page).toHaveURL(/q=Bilgisayar/);
  await expect(page).toHaveURL(/pt=SAY/);
  await expect(page).toHaveURL(/il=34/);
  const rows = page.locator('tbody tr');
  await expect(rows.first()).toContainText('Bilgisayar Mühendisliği');
  for (const row of await rows.all()) {
    await expect(row).toContainText('İstanbul');
    await expect(row).toContainText('SAY');
  }
});

test('iki üniversitenin kontenjan, taban puan ve sırası karşılaştırılır', async ({ page }) => {
  await page.goto('/karsilastir?b=Bilgisayar+M%C3%BChendisli%C4%9Fi');
  const picked = page.getByRole('list', { name: 'Seçilen üniversiteler' }).getByRole('listitem');
  await page.getByRole('button', { name: 'Boğaziçi Üniversitesi ekle', exact: true }).click();
  await expect(picked).toHaveCount(1);
  await page.getByRole('button', { name: 'Orta Doğu Teknik Üniversitesi ekle', exact: true }).click();
  await expect(picked).toHaveCount(2);
  const comparison = page.getByRole('table').filter({
    has: page.getByRole('rowheader', { name: 'Taban puan' }),
  });
  for (const metric of ['Kontenjan', 'Taban sıra', 'Taban puan']) {
    const row = comparison.getByRole('row').filter({
      has: page.getByRole('rowheader', { name: metric, exact: true }),
    });
    await expect(row.getByRole('cell')).toHaveCount(2);
    for (const value of await row.getByRole('cell').all()) {
      await expect(value).toHaveText(/\d/);
    }
  }
});

test('analiz paneli oturum ister ve örnek hesapla açılır', async ({ page }) => {
  await page.goto('/panel');
  await expect(page).toHaveURL(/\/giris/);
  await page.getByLabel('Kullanıcı adı', { exact: true }).fill('demo');
  await page.getByLabel('Parola', { exact: true }).fill('unirota');
  await page.getByRole('button', { name: 'Giriş yap', exact: true }).click();
  await expect(page).toHaveURL(/\/panel/);
  await expect(page.getByRole('link', { name: 'Genel bakış', exact: false }).first()).toBeVisible();
});

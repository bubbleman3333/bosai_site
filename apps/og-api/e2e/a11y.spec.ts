import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { waitPreview } from './helpers';

for (const path of ['/', '/docs']) {
  test(`axe: ${path} に serious / critical の違反がない`, async ({ page }) => {
    await page.goto(path);
    if (path === '/') await waitPreview(page);
    else await expect(page.locator('#plan-rows th').first()).toBeVisible();
    const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    const bad = r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    expect(bad.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 5).join(', ')}`)).toEqual([]);
  });
}

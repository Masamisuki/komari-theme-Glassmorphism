import { expect, test } from '@playwright/test'
import { installKomariFixture } from './fixtures/komari'

for (const scenario of [
  { name: 'light desktop', dark: false, full: true, width: 1280, height: 900 },
  { name: 'dark mobile', dark: true, full: true, width: 390, height: 844 },
  { name: 'default desktop', dark: false, full: false, width: 1280, height: 900 },
]) {
  test(`metric charts render on ${scenario.name}`, async ({ page }) => {
    await page.setViewportSize(scenario)
    await installKomariFixture(page, { dark: scenario.dark, hideEarth: true, fullChartDashboard: scenario.full })
    await page.goto('/instance/00000000-0000-4000-8000-000000000004')
    await page.getByRole('tab', { name: '负载', exact: true }).click()
    const dashboard = page.locator('[data-load-chart-dashboard]')
    const charts = dashboard.locator('.echarts')
    await expect(charts).toHaveCount(scenario.full ? 12 : 6)
    await dashboard.screenshot({ path: `test-results/chart-legends-${scenario.name.replaceAll(' ', '-')}.png` })
    await expect(page.locator('html')).toHaveJSProperty('scrollWidth', await page.locator('html').evaluate(element => element.clientWidth))
  })
}

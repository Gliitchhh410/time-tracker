import { test, expect } from '@playwright/test'
import { setup } from './fixtures.js'

for (const dark of [false, true]) {
  test(`Confirm shift cancellation in ${dark ? 'dark' : 'light'} mode`, async ({ page }, info) => {
    const { go, snap } = await setup(page, info, false)
    await page.addInitScript(
      (mode) => localStorage.setItem('tt.theme', mode),
      dark ? 'dark' : 'light',
    )
    const requests: unknown[] = []
    await page.route('**/shifts/*', async (route) => {
      requests.push(route.request().postDataJSON())
      await route.fulfill({ json: {} })
    })
    await page.goto('http://localhost:5173/')
    await page.locator('input[name=email]').fill('manager@example.test')
    await page.locator('input[name=password]').fill('test-only')
    await go('Sign in')
    await go('Shift planner')
    await page.locator('.shift-cell').first().click()
    const location = page.getByLabel('Location', { exact: true })
    await location.fill('Draft location')
    const cancel = page.getByRole('button', { name: 'Cancel shift', exact: true })
    await cancel.click()
    const confirm = page.getByRole('dialog', { name: 'Cancel this shift?' })
    await expect(confirm).toContainText('Cairo HQ')
    await expect(page.locator('.app.dark')).toHaveCount(dark ? 1 : 0)
    await expect(page.getByRole('button', { name: 'Keep shift' })).toBeFocused()
    await snap('confirm')
    await page.keyboard.press('Escape')
    await expect(cancel).toBeFocused()
    await expect(location).toHaveValue('Draft location')
    await cancel.click()
    await go('Keep shift')
    await expect(location).toHaveValue('Draft location')
    expect(requests).toHaveLength(0)
    await cancel.click()
    await confirm.getByRole('button', { name: 'Cancel shift' }).click()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    expect(requests).toEqual([{ cancel: true }])
  })
}

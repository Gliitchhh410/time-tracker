import { test, expect } from '@playwright/test'
import { setup, staff } from './fixtures.js'
import ExcelJS from 'exceljs'
const mobileUrl = 'http://localhost:8081/'
test('employee account and clock', async ({ page }, info) => {
  const { go, snap, signInEmployee } = await setup(page, info, true)
  await page.goto(mobileUrl)
  const ready = () => page.getByText('Create account', { exact: true }).waitFor()
  await ready()
  await expect(page.getByText(/Offline demo|No manager sync/)).toHaveCount(0)
  await snap('sign-in')
  await go('Create account')
  await snap('register')
  for (const [i, v] of ['Example Employee', 'example@example.test', 'test-only'].entries())
    await page.locator('input').nth(i).fill(v)
  await go('Create account')
  await page.getByText('Verify email', { exact: true }).waitFor()
  await snap('verify')
  await go('Back to sign in')
  await go('Forgot password')
  await snap('forgot')
  await page.locator('input').first().fill('example@example.test')
  await go('Send reset link')
  await page.getByText('Reset link', { exact: true }).waitFor()
  await snap('reset')
  await page.goto(mobileUrl + '?fixture=recovery#access_token=fixture&type=recovery')
  await page.getByText('Update password', { exact: true }).waitFor()
  await snap('new-password')
  for (const f of await page.locator('input').all()) await f.fill('test-only')
  await go('Update password')
  await page.getByText('Password updated', { exact: true }).waitFor()
  await snap('updated')
  await go('Back to sign in')
  await signInEmployee()
  for (const [label, name] of [
    ['Clock in', 'before'],
    ['Start break', 'working'],
    ['End break', 'break'],
    ['Clock out', 'resumed'],
    ['Confirm clock out', 'confirm'],
    ['View history', 'completed'],
  ]) {
    await page.getByText(label, { exact: true }).last().waitFor()
    if (name === 'break') await expect(page.getByText(/-\d+ of \d+ min taken/)).toHaveCount(0)
    await snap(name)
    await go(label)
  }
  await snap('history')
  await go('Shifts')
  await snap('shifts')
  await go('Profile')
  await snap('profile')
  await go('Light')
  await snap('dark-profile')
  await go('Clock')
  await snap('dark-clock')
})
test('manager dashboard', async ({ page }, info) => {
  const { go, snap } = await setup(page, info, false)
  await page.goto('http://localhost:5173/')
  await page.locator('input[name=email]').waitFor()
  await snap('login')
  await page.setViewportSize({ width: 360, height: 770 })
  await snap('compact-login')
  await page.setViewportSize({ width: 1366, height: 900 })
  await page.locator('input[name=email]').fill('manager@example.test')
  await page.locator('input[name=password]').fill('test-only')
  await go('Sign in')
  await page.locator('.review-row').first().waitFor()
  await snap('overview')
  await expect(page.locator('.sidebar a[href="/health"]')).toHaveCount(0)
  await page.locator('.hours-day button').first().focus()
  await expect(page.locator('.hours-tip')).toBeVisible()
  await snap('chart')
  await page.keyboard.press('Escape')
  await page.locator('.review-row').first().click()
  await snap('review')
  await page.keyboard.press('Escape')
  await go('Time entries')
  await snap('entries')
  await expect(page.locator('td .attendance-dot[data-state="working"]')).toHaveCount(1)
  await expect(page.locator('td .attendance-dot[data-state="break"]')).toHaveCount(1)
  await page.getByPlaceholder('Search employees').fill('missing')
  await snap('empty')
  await go('Shift planner')
  await snap('planner')
  for (const [selector, name] of [
    ['.add-cell', 'add'],
    ['.shift-cell', 'edit'],
  ]) {
    await page.locator(selector).first().click()
    await snap(name)
    await page.keyboard.press('Escape')
  }
  let finishWeek!: () => void
  const waitForWeek = new Promise<void>((resolve) => {
    finishWeek = resolve
  })
  await page.route('**/shifts?week=*', async (route) => {
    await waitForWeek
    await route.fulfill({ json: [] })
  })
  await page.getByRole('button', { name: 'Next week' }).click()
  await expect(page.locator('.planner[aria-busy="true"]')).toBeVisible()
  await expect(page.locator('.shift-cell,.add-cell')).toHaveCount(0)
  await snap('planner-loading')
  finishWeek()
  await expect(page.locator('.add-cell').first()).toBeVisible()
  await go('Today')
  await go('Reports')
  await snap('week')
  await go('Day')
  await snap('day')
  await page.setViewportSize({ width: 972, height: 730 })
  const strip = page.locator('header.top')
  await expect(strip).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
  await snap('report-tablet-light')
  await go('Appearance')
  await expect(strip).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
  await snap('report-tablet-dark')
  await go('Appearance')
  await page.setViewportSize({ width: 1366, height: 900 })
  await go('Month')
  await expect(page.locator('.report-placeholder').first()).toBeVisible()
  await page.screenshot({ path: info.outputPath('loading.png') })
  await expect(page.locator('.report-placeholder')).toHaveCount(0)
  await snap('month')
  await page.setViewportSize({ width: 1366, height: 420 })
  await page.evaluate(() => window.scrollTo(0, 180))
  await expect(strip).toHaveCSS('backdrop-filter', 'blur(12px)')
  await expect(strip).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
  await page.evaluate(() => window.scrollTo(0, 0))
  await expect(strip).toHaveCSS('backdrop-filter', 'none')
  await page.setViewportSize({ width: 1366, height: 900 })
  await expect(strip).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
  const download = page.waitForEvent('download')
  await go('Export Excel')
  const file = await download
  expect(file.suggestedFilename()).toMatch(/xlsx$/)
  const workbook = new ExcelJS.Workbook()
  await workbook.xlsx.readFile(await file.path())
  const [summary, sheet] = workbook.worksheets
  expect(summary.name).toBe('Team summary')
  expect(sheet.name).toBe('Daily hours')
  expect(summary.rowCount).toBe(6 + staff.length)
  expect(sheet.rowCount).toBe(5 + 31 * staff.length)
  expect(sheet.getColumn(7).hidden).toBe(true)
  expect(sheet.getCell('D22').value).toEqual(new Date('1899-12-30T02:00:00Z'))
  expect(sheet.getCell('D22').numFmt).toContain('[h]:mm:ss')
  expect(summary.getCell('C6').result).toEqual(new Date('1899-12-30T02:00:00Z'))
  expect(summary.getCell('C10').formula).toBe('SUM(C6:C9)')
  await go('Appearance')
  await go('Overview')
  await snap('dark')
  await page.setViewportSize({ width: 768, height: 900 })
  await snap('tablet')
})

test('employee avatar targets only the selected employee', async ({ page }, info) => {
  const { go, snap } = await setup(page, info, false)
  const sent: unknown[] = []
  await page.route('**/push/poke', async (route) => {
    sent.push(route.request().postDataJSON())
    await route.fulfill({ json: { sent: true } })
  })
  await page.goto('http://localhost:5173/')
  await page.locator('input[name=email]').fill('manager@example.test')
  await page.locator('input[name=password]').fill('test-only')
  await go('Sign in')
  for (const section of ['Overview', 'Time entries', 'Shift planner', 'Reports']) {
    if (section !== 'Overview') await go(section)
    const avatar = page.getByRole('button', { name: 'Employee actions for Sam Rivera' }).first()
    await avatar.click()
    const action = page.getByRole('button', { name: 'Poke employee' })
    await expect(action).toBeVisible()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    if (section === 'Time entries') {
      await snap('poke')
      await action.click()
      await expect(page.getByText('Poke sent to Sam Rivera')).toBeVisible()
    } else await page.keyboard.press('Escape')
  }
  expect(sent).toEqual([{ employee_id: staff[1].id }])
})
test('employee sees edited shift', async ({ page }, info) => {
  const { snap, changeShift, signInEmployee } = await setup(page, info, true)
  await page.goto(mobileUrl)
  await signInEmployee()
  await page.getByText('09:00', { exact: true }).first().waitFor()
  await snap('original')
  changeShift()
  await expect(page.getByText('11:15', { exact: true }).first()).toBeVisible({ timeout: 22000 })
  await snap('edited')
})

test('email confirmation and expired links return to the employee app', async ({ page }) => {
  // Exercise the local redirect without sending mail or presenting a real credential.
  await page.route('**/auth/me', (route) => route.fulfill({ json: staff[0] }))
  await page.goto('http://localhost:3000/#access_token=fixture&type=signup')
  await expect(page.getByText('Email confirmed. Sign in to continue.')).toBeVisible()
  expect(page.url()).toBe(mobileUrl)
  await page.goto('http://localhost:3000/?error_code=otp_expired')
  await expect(page.getByText(/This email link has expired/)).toBeVisible()
  expect(page.url()).toBe(mobileUrl)
})
test('reduced motion and manager-only access', async ({ page }, info) => {
  await setup(page, info, true)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('http://localhost:5173/')
  const form = page.getByRole('form', { name: 'Manager sign in' })
  await expect(form).toBeVisible()
  expect(
    await form.evaluate(
      (el) =>
        el
          .getAnimations({ subtree: true })
          .filter((a) => Number(a.effect?.getTiming().duration) > 1).length,
    ),
  ).toBe(0)
  await page.locator('input[name=email]').fill('employee@example.test')
  await page.locator('input[name=password]').fill('test-only')
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText(/manager access/i)
  await expect(page.getByText('Shift planner', { exact: true })).toHaveCount(0)
})
test('overview follows a live attendance event without a page reload', async ({ page }, info) => {
  const { go } = await setup(page, info, false)
  let showUpdate!: () => void
  const event = new Promise<void>((resolve) => {
    showUpdate = resolve
  })
  await page.route('http://localhost:3000/attendance/events', async (route) => {
    await event
    await route.fulfill({ contentType: 'text/event-stream', body: 'data: refresh\n\n' })
  })
  let changed = false
  await page.route('http://localhost:3000/time-entries?**', (route) =>
    changed
      ? route.fulfill({
          json: { items: [], total: 0, page: 1, server_time: '2026-12-17T10:01:00Z' },
        })
      : route.fallback(),
  )
  await page.goto('http://localhost:5173/')
  await page.locator('input[name=email]').fill('manager@example.test')
  await page.locator('input[name=password]').fill('test-only')
  await go('Sign in')
  await expect(page.getByText('2 of 4', { exact: true }).first()).toBeVisible()
  await expect(page.locator('.attendance-dot')).toHaveCount(2)
  await expect(page.locator('.attendance-dot[data-state="working"]').first()).toBeVisible()
  changed = true
  showUpdate()
  await expect(page.getByText('0 of 4', { exact: true }).first()).toBeVisible({ timeout: 4000 })
  await expect(page.locator('.attendance-dot')).toHaveCount(0)
})

test('time entries keep historical rows while live attendance changes', async ({ page }, info) => {
  const { go } = await setup(page, info, false)
  await page.goto('http://localhost:5173/')
  await page.locator('input[name=email]').fill('manager@example.test')
  await page.locator('input[name=password]').fill('test-only')
  await go('Sign in')
  await expect(page.locator('.roster .attendance-dot')).toHaveCount(2)
  let notify!: () => void
  const event = new Promise<void>((resolve) => {
    notify = resolve
  })
  await page.route('http://localhost:3000/attendance/events', async (route) => {
    await event
    await route.fulfill({ contentType: 'text/event-stream', body: 'data: refresh\n\n' })
  })
  await go('Time entries')
  await expect(page.locator('td .attendance-dot')).toHaveCount(2)
  await page.route('http://localhost:3000/time-entries?**', (route) =>
    new URL(route.request().url()).searchParams.has('overview')
      ? route.fulfill({
          json: { items: [], total: 0, page: 1, server_time: '2026-12-17T10:01:00Z' },
        })
      : route.fallback(),
  )
  notify()
  await expect(page.locator('td .attendance-dot')).toHaveCount(0)
  await expect(page.locator('td .person-cell')).toHaveCount(3)
})

test('compact profile fits, week motion and return action stay scoped', async ({ page }, info) => {
  const { go, snap, signInEmployee } = await setup(page, info, true)
  await page.setViewportSize({ width: 838, height: 677 })
  await page.goto(mobileUrl)
  await page.getByText('Create account', { exact: true }).waitFor()
  await snap('centered')
  const logo = await page.getByLabel('Time Tracker', { exact: true }).first().boundingBox()
  const end = await page.getByText('Create account', { exact: true }).boundingBox()
  expect(Math.abs(logo!.y - (677 - end!.y - end!.height))).toBeLessThan(32)
  await signInEmployee()
  await go('Profile')
  await go('Light')
  await snap('compact-profile')
  const overflow = () =>
    page.getByText('Change photo', { exact: true }).evaluate((el) => {
      let max = 0
      for (let node: HTMLElement | null = el as HTMLElement; node; node = node.parentElement) {
        if (['scroll', 'auto'].includes(getComputedStyle(node).overflowY))
          max = Math.max(max, node.scrollHeight - node.clientHeight)
      }
      return max
    })
  expect(await overflow()).toBeLessThanOrEqual(1)
  await go('API status')
  await expect(page.getByText('API connected')).toBeVisible()
  expect(await overflow()).toBeLessThanOrEqual(1)
  await go('Shifts')
  const next = page.getByRole('button', { name: 'Next week' })
  await next.click()
  await expect(page.getByText(/Dec 21 – Dec 27/)).toBeVisible()
  const inMotion = () =>
    page.evaluate(() =>
      document
        .getAnimations()
        .some(
          (animation) =>
            animation.effect instanceof KeyframeEffect &&
            animation.effect
              .getKeyframes()
              .some((frame) => String(frame.transform).includes('translateX')),
        ),
    )
  expect(await inMotion()).toBeTruthy()
  const thumb = page.getByTestId('scroll-thumb')
  await expect(thumb).toHaveCSS('opacity', '0')
  await page.mouse.move(420, 450)
  await page.mouse.wheel(0, 150)
  await expect(thumb).not.toHaveCSS('opacity', '0')
  // Advance Animated's controlled clock as the real scroll-idle timer expires.
  let frame = Date.parse('2026-12-17T10:00:02Z')
  await expect
    .poll(
      async () => {
        frame += 250
        await page.clock.setFixedTime(new Date(frame))
        return thumb.evaluate((el) => getComputedStyle(el).opacity)
      },
      { intervals: [100] },
    )
    .toBe('0')
  await page.mouse.wheel(0, -300)
  await next.click()
  await next.click()
  await next.click()
  await snap('empty-week')
  const reset = page.getByRole('button', { name: 'This week' })
  expect((await reset.boundingBox())?.width).toBeLessThan(135)
  await reset.click()
  await expect(page.getByText(/Dec 14 – Dec 20/)).toBeVisible()
  await go('History')
  await page.getByRole('button', { name: 'Previous week' }).click()
  await snap('week-history')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.getByRole('button', { name: 'Previous week' }).click()
  await expect(page.getByText(/Nov 30 – Dec 6/)).toBeVisible()
})

test('week browsing ignores an outdated response and keeps clock data separate', async ({
  page,
}, info) => {
  const { go, snap, signInEmployee } = await setup(page, info, true)
  await page.goto(mobileUrl)
  await signInEmployee()
  await page.getByText('09:00', { exact: true }).first().waitFor()
  await go('Shifts')
  const next = page.getByRole('button', { name: 'Next week' })
  const first = page.waitForRequest((req) => req.url().includes('/shifts/my?from=2026-12-21'))
  let release!: () => void
  const delay = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route('**/shifts/my?from=2026-12-21*', async (route) => {
    await delay
    await route.fulfill({ json: [] })
  })
  await page.route('**/shifts/my?from=2026-12-28*', (route) =>
    route.fulfill({
      json: [
        {
          id: 'next',
          user_id: staff[0].id,
          planned_start: '2026-12-29T08:00:00Z',
          planned_end: '2026-12-29T16:00:00Z',
          cancelled_at: null,
          location: 'New location',
        },
      ],
    }),
  )
  await next.click()
  await first
  await expect(page.getByLabel('Loading shifts')).toBeVisible()
  await snap('shifts-loading')
  await expect(page.getByText('Cairo HQ', { exact: true })).toHaveCount(0)
  await next.click()
  await expect(page.getByText('New location')).toBeVisible()
  release()
  await go('This week')
  await expect(page.getByText('Cairo HQ', { exact: true })).toBeVisible()
  await go('Clock')
  await expect(page.getByText('09:00', { exact: true }).first()).toBeVisible()

  await go('Profile')
  const theme = page.getByRole('switch', { name: 'Dark mode' })
  await theme.click()
  await expect(theme).toBeChecked()
  await snap('appearance')
  await go('History')
  let finish!: () => void
  const wait = new Promise<void>((resolve) => {
    finish = resolve
  })
  await page.route('**/time-entries/my?from=2026-12-21*', async (route) => {
    await wait
    await route.fallback()
  })
  await next.click()
  await expect(page.getByLabel('Loading history')).toBeVisible()
  await snap('history-loading')
  finish()
  await expect(page.getByText('No completed entries this week.')).toBeVisible()
})

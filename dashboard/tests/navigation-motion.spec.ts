import { expect, test } from '@playwright/test'
import { setup } from './fixtures.js'

for (const mobile of [false, true]) {
  test(`${mobile ? 'Employee' : 'Manager'} navigation animates and settles`, async ({
    page,
  }, info) => {
    const { go, signInEmployee } = await setup(page, info, mobile)
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.goto(mobile ? 'http://localhost:8081/' : 'http://localhost:5173/')
    if (mobile) await signInEmployee()
    else {
      await page.locator('input[name=email]').fill('manager@example.test')
      await page.locator('input[name=password]').fill('test-only')
      await go('Sign in')
      await page.locator('.review-row').first().waitFor()
    }
    const pages = mobile
      ? ['Profile', 'Shifts', 'History', 'Clock']
      : ['Time entries', 'Shift planner', 'Reports', 'Overview']
    for (const label of pages) {
      await test.step(label, async () => {
        await page.waitForTimeout(420)
        await go(label)
        const moving = () =>
          page.evaluate(
            (employee) =>
              document
                .getAnimations()
                .some(
                  (animation) =>
                    animation.playState === 'running' &&
                    (employee
                      ? animation instanceof Animation &&
                        (animation.effect as KeyframeEffect)
                          ?.getKeyframes()
                          .some((frame) => String(frame.transform).includes('translateX'))
                      : animation instanceof CSSAnimation && animation.animationName === 'reveal'),
                ),
            mobile,
          )
        await expect.poll(moving, { intervals: [16], timeout: 1000 }).toBe(true)
        await expect.poll(moving, { timeout: 1500 }).toBe(false)
      })
    }
  })
}

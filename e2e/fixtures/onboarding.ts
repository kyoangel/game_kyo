import type { Page } from '@playwright/test';

/** Marks the first-run tutorial as done so clean-run assertions are not covered by it. Key = platform prefix `gk:` + `<slug>:` + `onboarding`. */
export async function skipOnboarding(page: Page, slug = 'dodge-drop'): Promise<void> {
  await page.addInitScript((s) => {
    localStorage.setItem(`gk:${s}:onboarding`, JSON.stringify({ shown: 2, completed: true }));
  }, slug);
}

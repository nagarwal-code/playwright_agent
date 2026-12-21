// Detects a Cloudflare Turnstile human check and waits for a PERSON to complete it.
// It never clicks, solves or manipulates the check.
const TOKEN = 'input[name="cf-turnstile-response"]';

// 'NO_CHALLENGE' | 'CHALLENGE_PENDING' | 'POTENTIALLY_VERIFIED' (token present: the check was completed)
export async function checkCloudflare(page) {
  const present = page.frames().some((f) => f.url().includes('challenges.cloudflare.com')) || (await page.locator(`.cf-turnstile, ${TOKEN}`).count()) > 0;
  if (!present) return 'NO_CHALLENGE';
  const token = await page.locator(TOKEN).first().inputValue().catch(() => '');
  return token ? 'POTENTIALLY_VERIFIED' : 'CHALLENGE_PENDING';
}

export async function waitForHuman(page, ms = 120_000) {
  const end = Date.now() + ms;
  let status = await checkCloudflare(page);
  while (status === 'CHALLENGE_PENDING' && Date.now() < end) {
    await page.waitForTimeout(1000);
    status = await checkCloudflare(page);
  }
  return status;
}

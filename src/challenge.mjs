// Detects a Cloudflare Turnstile human check. Completing it is left to a PERSON.
// It never clicks, solves or manipulates the check.
const TOKEN = 'input[name="cf-turnstile-response"]';

// 'NO_CHALLENGE' | 'CHALLENGE_PENDING' | 'POTENTIALLY_VERIFIED' (token present: the check was completed)
export async function checkCloudflare(page) {
  const present = page.frames().some((f) => f.url().includes('challenges.cloudflare.com')) || (await page.locator(`.cf-turnstile, ${TOKEN}`).count()) > 0;
  if (!present) return 'NO_CHALLENGE';
  const token = await page.locator(TOKEN).first().inputValue().catch(() => '');
  return token ? 'POTENTIALLY_VERIFIED' : 'CHALLENGE_PENDING';
}

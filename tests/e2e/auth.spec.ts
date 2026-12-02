import type { Page } from '@playwright/test';
import { test, expect, apiSignUp } from './fixtures';
import { emailsTo, readLastEmail } from './helpers/mailbox';

/** The page's own error box (Next.js also renders a hidden route announcer with role=alert). */
const formAlert = (page: Page) => page.locator('main [role="alert"]');

const VERIFY_SUBJECT = 'أكّد إيميلك في «كان يا ما كان»';
const RESET_SUBJECT = 'استعادة كلمة المرور';

test('sign up, confirm the email, and land in مكتبتي', async ({ page, account }) => {
  await page.goto('/auth/sign-up');
  await page.getByLabel('الاسم').fill(account.name);
  await page.getByLabel('الإيميل').fill(account.email);
  await page.getByLabel('كلمة المرور', { exact: true }).fill(account.password);
  await page.getByRole('button', { name: 'أنشئ حسابك' }).click();

  await expect(page).toHaveURL(/\/auth\/check-email$/);
  await expect(page.getByText(`أرسلنا لك رابط التأكيد على ${account.email}`)).toBeVisible();

  const mail = await readLastEmail(account.email, { subject: VERIFY_SUBJECT });
  await page.goto(mail.link);
  await expect(page).toHaveURL(/\/my$/);
  await expect(page.getByRole('heading', { name: `أهلًا ${account.name}` })).toBeVisible();
});

test('sign-up form shows Arabic field errors', async ({ page }) => {
  await page.goto('/auth/sign-up');
  await page.getByLabel('الاسم').fill('ع');
  await page.getByLabel('الإيميل').fill('ليس-إيميل');
  await page.getByLabel('كلمة المرور', { exact: true }).fill('123');
  await page.getByRole('button', { name: 'أنشئ حسابك' }).click();
  await expect(page.getByText('الاسم لازم يكون من 2 إلى 60 حرف')).toBeVisible();
  await expect(page.getByText('اكتب إيميل صحيح')).toBeVisible();
  await expect(page.getByText('كلمة المرور لازم تكون 8 أحرف على الأقل')).toBeVisible();
});

test('wrong password shows an Arabic error', async ({ page, createVerifiedAccount }) => {
  const a = await createVerifiedAccount();
  await page.goto('/auth/sign-in');
  await page.getByLabel('الإيميل').fill(a.email);
  await page.getByLabel('كلمة المرور', { exact: true }).fill('kalimat-ghalat');
  await page.getByRole('button', { name: 'سجّل دخولك' }).click();
  await expect(formAlert(page)).toHaveText('الإيميل أو كلمة المرور غير صحيحة');
});

test('unverified account is told to confirm and can resend the link', async ({ page, request, account, baseURL }) => {
  await apiSignUp(request, baseURL!, account);
  await page.goto('/auth/sign-in');
  await page.getByLabel('الإيميل').fill(account.email);
  await page.getByLabel('كلمة المرور', { exact: true }).fill(account.password);
  await page.getByRole('button', { name: 'سجّل دخولك' }).click();
  await expect(formAlert(page)).toHaveText('أكّد إيميلك أولًا');
  const before = (await emailsTo(account.email)).length;
  await page.getByRole('button', { name: 'أرسل رابط التأكيد مرة ثانية' }).click();
  await expect(page.getByText('أرسلنا رابط جديد على إيميلك')).toBeVisible();
  await expect.poll(async () => (await emailsTo(account.email)).length).toBe(before + 1);
});

test('the 6th quick sign-in is told to wait', async ({ page, createVerifiedAccount }) => {
  const a = await createVerifiedAccount();
  await page.goto('/auth/sign-in');
  await page.getByLabel('الإيميل').fill(a.email);
  await page.getByLabel('كلمة المرور', { exact: true }).fill('kalimat-ghalat');
  const button = page.getByRole('button', { name: 'سجّل دخولك' });
  for (let i = 0; i < 5; i++) {
    await button.click();
    await expect(formAlert(page)).toHaveText('الإيميل أو كلمة المرور غير صحيحة');
    await expect(button).toBeEnabled();
  }
  await button.click();
  await expect(formAlert(page)).toHaveText('محاولات كثيرة، انتظر شوي وجرّب مرة ثانية');
});

test('forgot password → reset → sign in with the new password only', async ({ page, createVerifiedAccount }) => {
  const a = await createVerifiedAccount();
  await page.goto('/auth/sign-in');
  await page.getByRole('link', { name: 'نسيت كلمة المرور؟' }).click();
  await expect(page).toHaveURL(/\/auth\/forgot$/);
  await page.getByLabel('الإيميل').fill(a.email);
  await page.getByRole('button', { name: 'أرسل رابط الاستعادة' }).click();
  await expect(page.getByText('إذا كان الإيميل مسجّل عندنا، أرسلنا لك رابط الاستعادة')).toBeVisible();

  const mail = await readLastEmail(a.email, { subject: RESET_SUBJECT });
  await page.goto(mail.link);
  await expect(page).toHaveURL(/\/auth\/reset\?token=/);
  await page.getByLabel('كلمة المرور الجديدة').fill('kalimat-jadida-e2e-2');
  await page.getByLabel('أعد كتابة كلمة المرور').fill('kalimat-jadida-e2e-2');
  await page.getByRole('button', { name: 'احفظ كلمة المرور' }).click();
  await expect(page).toHaveURL(/\/auth\/sign-in\?reset=1$/);
  await expect(page.getByText('تم تغيير كلمة المرور، سجّل دخولك بالكلمة الجديدة')).toBeVisible();

  await page.getByLabel('الإيميل').fill(a.email);
  await page.getByLabel('كلمة المرور', { exact: true }).fill(a.password);
  await page.getByRole('button', { name: 'سجّل دخولك' }).click();
  await expect(formAlert(page)).toHaveText('الإيميل أو كلمة المرور غير صحيحة');

  await page.getByLabel('كلمة المرور', { exact: true }).fill('kalimat-jadida-e2e-2');
  await page.getByRole('button', { name: 'سجّل دخولك' }).click();
  await expect(page).toHaveURL(/\/my$/);
});

test('a reset link used twice shows a clear error with a way forward', async ({ page, createVerifiedAccount }) => {
  const a = await createVerifiedAccount();
  await page.goto('/auth/forgot');
  await page.getByLabel('الإيميل').fill(a.email);
  await page.getByRole('button', { name: 'أرسل رابط الاستعادة' }).click();
  const mail = await readLastEmail(a.email, { subject: RESET_SUBJECT });

  await page.goto(mail.link);
  await page.getByLabel('كلمة المرور الجديدة').fill('kalimat-jadida-e2e-3');
  await page.getByLabel('أعد كتابة كلمة المرور').fill('kalimat-jadida-e2e-3');
  await page.getByRole('button', { name: 'احفظ كلمة المرور' }).click();
  await expect(page).toHaveURL(/\/auth\/sign-in\?reset=1$/);

  await page.goto(mail.link);
  await expect(page.getByText('انتهت صلاحية الرابط أو استُخدم من قبل')).toBeVisible();
  await page.getByRole('link', { name: 'اطلب رابطًا جديدًا' }).click();
  await expect(page).toHaveURL(/\/auth\/forgot$/);
});

test('a broken verification link shows a clear error with a way forward', async ({ page }) => {
  await page.goto('/api/auth/verify-email?token=not-a-real-token&callbackURL=%2Fauth%2Fverified%3Fnext%3D%252Fmy');
  await expect(page.getByText('انتهت صلاحية الرابط أو استُخدم من قبل')).toBeVisible();
  await page.getByRole('link', { name: 'اطلب رابطًا جديدًا' }).click();
  await expect(page).toHaveURL(/\/auth\/check-email$/);
});

test('both auth pages offer Google and call the social sign-in endpoint', async ({ page }) => {
  for (const path of ['/auth/sign-in', '/auth/sign-up']) {
    await page.goto(path);
    let called = false;
    await page.route('**/api/auth/sign-in/social', async (route) => {
      called = true;
      expect(route.request().postDataJSON()).toMatchObject({ provider: 'google', errorCallbackURL: '/auth/sign-in' });
      await route.abort();
    });
    await page.getByRole('button', { name: 'المتابعة بحساب Google' }).click();
    await expect.poll(() => called).toBe(true);
    await page.unroute('**/api/auth/sign-in/social');
  }
});

test('a signed-in normal user gets 404 on /admin', async ({ page, createVerifiedAccount }) => {
  const a = await createVerifiedAccount();
  await page.goto('/auth/sign-in?next=%2Fadmin');
  await page.getByLabel('الإيميل').fill(a.email);
  await page.getByLabel('كلمة المرور', { exact: true }).fill(a.password);
  await page.getByRole('button', { name: 'سجّل دخولك' }).click();
  await page.waitForURL(/\/admin$/);
  const res = await page.goto('/admin');
  expect(res?.status()).toBe(404);
});

test('sign-in works with the keyboard alone and focus is visible', async ({ page, createVerifiedAccount }) => {
  const a = await createVerifiedAccount();
  await page.goto('/auth/sign-in');
  await page.getByLabel('الإيميل').focus();
  const outline = await page.evaluate(() => getComputedStyle(document.activeElement!).outlineStyle);
  expect(outline).not.toBe('none');
  await page.keyboard.type(a.email);
  await page.keyboard.press('Tab');
  await page.keyboard.type(a.password);
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/my$/);
});

test('an admin can open the admin panel', async ({ page, createVerifiedAccount }) => {
  const a = await createVerifiedAccount();
  const { Client } = await import('pg');
  const db = new Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();
  await db.query(`update "user" set role = 'admin' where email = $1`, [a.email]);
  await db.end();

  await page.goto('/auth/sign-in?next=%2Fadmin');
  await page.getByLabel('الإيميل').fill(a.email);
  await page.getByLabel('كلمة المرور', { exact: true }).fill(a.password);
  await page.getByRole('button', { name: 'سجّل دخولك' }).click();
  await expect(page.getByRole('heading', { name: 'لوحة الأدمن' })).toBeVisible();
  const res = await page.goto('/admin');
  expect(res?.status()).toBe(200);
});

test('a cancelled Google sign-in comes back to an Arabic message', async ({ page }) => {
  await page.goto('/auth/sign-in?error=access_denied');
  await expect(formAlert(page)).toHaveText('ألغيت الدخول بحساب Google');
});

test('Google sign-in for an unconfirmed email explains what to do', async ({ page }) => {
  await page.goto('/auth/sign-in?error=account%20not%20linked');
  await expect(formAlert(page)).toHaveText('أكّد إيميلك أولًا، وبعدها تقدر تدخل بحساب Google');
  await page.getByRole('link', { name: 'أرسل رابط التأكيد' }).click();
  await expect(page).toHaveURL(/\/auth\/check-email$/);
});

test('signing out from مكتبتي ends the session', async ({ page, createVerifiedAccount }) => {
  const a = await createVerifiedAccount();
  await page.goto('/auth/sign-in');
  await page.getByLabel('الإيميل').fill(a.email);
  await page.getByLabel('كلمة المرور', { exact: true }).fill(a.password);
  await page.getByRole('button', { name: 'سجّل دخولك' }).click();
  await expect(page).toHaveURL(/\/my$/);
  // On phones the header links fold behind «القائمة».
  const menu = page.getByRole('button', { name: 'القائمة' });
  if (await menu.isVisible()) await menu.click();
  await page.getByRole('button', { name: 'سجّل خروجك' }).click();
  await expect(page).toHaveURL(/\/$/);
  await page.goto('/my');
  await expect(page).toHaveURL(/\/auth\/sign-in\?next=%2Fmy$/);
});

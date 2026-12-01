import type { EmailMessage } from './sender';

const escape = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function layout(heading: string, body: string, buttonLabel: string, url: string, note: string): string {
  const href = escape(url);
  return `<!doctype html>
<html lang="ar" dir="rtl">
<body style="margin:0;padding:24px;background:#E9D8B6;font-family:Amiri,'Times New Roman',serif;color:#3B2A1C">
  <div style="max-width:520px;margin:0 auto;background:#F4E9D2;border:1px solid #D9C29A;border-radius:14px;padding:28px;text-align:right">
    <div style="font-size:26px;font-weight:700;margin-bottom:12px">كان يا ما كان</div>
    <h1 style="font-size:22px;margin:0 0 10px">${escape(heading)}</h1>
    <p style="font-size:18px;line-height:1.8;margin:0 0 22px">${escape(body)}</p>
    <a href="${href}" style="display:inline-block;background:#96552E;color:#FFF6E6;text-decoration:none;font-size:18px;padding:10px 26px;border-radius:10px">${escape(buttonLabel)}</a>
    <p style="font-size:14px;color:#5C4128;line-height:1.7;margin:22px 0 0">${escape(note)}</p>
  </div>
</body>
</html>`;
}

export function verificationEmail(to: string, name: string, url: string): EmailMessage {
  return {
    to,
    subject: 'أكّد إيميلك في «كان يا ما كان»',
    html: layout(
      `أهلًا ${name}`,
      'باقي خطوة وحدة: أكّد إيميلك عشان نحفظ لك مكانك في الكتب وسلسلة قراءتك.',
      'أكّد إيميلي',
      url,
      'الرابط صالح لمدة ساعة. إذا ما سجّلت أنت في الموقع، تجاهل هذي الرسالة.',
    ),
    text: `أهلًا ${name}\nأكّد إيميلك في «كان يا ما كان» من هذا الرابط (صالح لمدة ساعة):\n${url}`,
  };
}

/** Sent to the owner when someone signs up again with their email (sign-up itself never reveals this). */
export function existingAccountEmail(to: string, name: string, signInUrl: string, usesGoogle: boolean): EmailMessage {
  const body = usesGoogle
    ? 'أحد حاول ينشئ حساب جديد بإيميلك، وعندك حساب من قبل. سجّل دخولك بحساب Google.'
    : 'أحد حاول ينشئ حساب جديد بإيميلك، وعندك حساب من قبل. سجّل دخولك، وإذا نسيت كلمة المرور تقدر تستعيدها من صفحة الدخول.';
  return {
    to,
    subject: 'عندك حساب في «كان يا ما كان»',
    html: layout(`أهلًا ${name}`, body, 'سجّل دخولك', signInUrl, 'إذا ما كنت أنت، تجاهل هذي الرسالة وحسابك بأمان.'),
    text: `أهلًا ${name}\n${body}\n${signInUrl}`,
  };
}

export function resetPasswordEmail(to: string, name: string, url: string): EmailMessage {
  return {
    to,
    subject: 'استعادة كلمة المرور',
    html: layout(
      `أهلًا ${name}`,
      'طلبت تغيير كلمة المرور. اضغط الزر واختر كلمة مرور جديدة.',
      'اختر كلمة مرور جديدة',
      url,
      'الرابط صالح لمدة ساعة ويُستخدم مرة وحدة. إذا ما طلبت هذا، تجاهل الرسالة وكلمة مرورك ما راح تتغيّر.',
    ),
    text: `أهلًا ${name}\nلاختيار كلمة مرور جديدة افتح هذا الرابط (صالح لمدة ساعة):\n${url}`,
  };
}

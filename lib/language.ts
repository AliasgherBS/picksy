/**
 * The en/ur string table (§16.2 verbatim) and a tiny lookup.
 *
 * Browser-safe: this is one of the three `lib/` modules `components/` and
 * `lib/client/` may import (§12.1).
 *
 * Voice (§16.1): plain, warm, slightly dry. Short sentences. Never an
 * exclamation mark, never "Oops!".
 */

export type Locale = 'en' | 'ur';

export const STRINGS = {
  'tagline': { en: 'One link. Everyone picks.', ur: 'ایک لنک۔ سب کا فیصلہ۔' },
  'sub': { en: 'Send the options. Get the answer.', ur: 'آپشنز بھیجیں، جواب پائیں۔' },
  'cta.primary': { en: 'Ask people', ur: 'پوچھیں' },
  'compose.empty': { en: 'Add 2 to 6 photos', ur: 'دو سے چھ تصویریں شامل کریں' },
  'compose.camera': { en: 'Take a photo', ur: 'تصویر لیں' },
  'compose.gallery': { en: 'From gallery', ur: 'گیلری سے' },
  'compose.mic.idle': { en: 'Hold and say what they are', ur: 'دبا کر بتائیں' },
  'compose.mic.recording': { en: 'Listening…', ur: 'سن رہے ہیں…' },
  'compose.mic.fallback': {
    en: 'Type it instead — e.g. "first one green 18,000, second grey 22,000"',
    ur: 'لکھ کر بتائیں',
  },
  'compose.ai': { en: 'Let AI fill the rest', ur: 'باقی خود بھر جائے' },
  'compose.regions': {
    en: 'More than one thing in this photo? Mark them.',
    ur: 'ایک تصویر میں کئی چیزیں؟ نشان لگائیں۔',
  },
  'compose.question': { en: 'What are you asking?', ur: 'کیا پوچھنا ہے؟' },
  'compose.question.default': { en: 'Which one?', ur: 'کون سا؟' },
  'compose.submit': { en: 'Get the link', ur: 'لنک بنائیں' },
  'share.title': { en: 'Send it', ur: 'بھیجیں' },
  'share.whatsapp': { en: 'Share on WhatsApp', ur: 'واٹس ایپ پر بھیجیں' },
  'share.copy': { en: 'Copy link', ur: 'لنک کاپی کریں' },
  'share.copied': { en: 'Copied', ur: 'کاپی ہو گیا' },
  'vote.prompt': { en: 'Tap the one you like', ur: 'جو پسند ہے اس پر ٹیپ کریں' },
  'vote.region': { en: 'Tap the exact one', ur: 'بالکل وہی ٹیپ کریں' },
  'vote.reason': { en: 'Why? (optional)', ur: 'کیوں؟ (اختیاری)' },
  'vote.name': { en: 'Your name', ur: 'آپ کا نام' },
  'vote.submit': { en: 'Send my pick', ur: 'میرا جواب بھیجیں' },
  'vote.sent': { en: 'Your pick is in', ur: 'آپ کا جواب آ گیا' },
  'vote.change': { en: 'Change my pick', ur: 'جواب بدلیں' },
  'result.leading': { en: '{option} is ahead', ur: '{option} آگے ہے' },
  'result.winner': { en: '{option} wins', ur: '{option} جیت گیا' },
  'result.tie': { en: 'It is a tie', ur: 'برابر ہے' },
  'result.none': { en: 'No picks yet', ur: 'ابھی کوئی جواب نہیں' },
  'result.save': { en: 'Save image', ur: 'تصویر محفوظ کریں' },
  'owner.close': { en: 'Close voting', ur: 'ووٹنگ بند کریں' },
  'owner.closed': { en: 'Voting closed', ur: 'ووٹنگ بند ہے' },
  'owner.delete': { en: 'Delete this', ur: 'حذف کریں' },
  'err.tooFew': { en: 'Add at least two options', ur: 'کم از کم دو آپشن شامل کریں' },
  'err.tooMany': { en: 'Six options is the limit', ur: 'زیادہ سے زیادہ چھ' },
  'err.tooBig': {
    en: 'That photo is too large. Try another.',
    ur: 'تصویر بہت بڑی ہے',
  },
  'err.expired': { en: 'This link has expired', ur: 'یہ لنک ختم ہو چکا ہے' },
  'err.closed': {
    en: 'Voting has closed on this one',
    ur: 'اس پر ووٹنگ بند ہو چکی ہے',
  },
  'err.generic': { en: 'That did not work. Try again.', ur: 'دوبارہ کوشش کریں' },
  'ai.busy': {
    en: 'Filling these in by hand today — the assistant is resting.',
    ur: 'آج خود لکھ لیں',
  },
} as const;

export type StringKey = keyof typeof STRINGS;

/**
 * `t('result.leading', 'ur', { option: 'سبز' })`. Interpolation is a literal
 * `{name}` swap; there is no formatter and there does not need to be.
 */
export function t(
  key: StringKey,
  locale: Locale = 'en',
  vars?: Record<string, string>,
): string {
  const entry = STRINGS[key];
  let text: string = entry[locale] ?? entry.en;
  if (vars) {
    for (const [name, value] of Object.entries(vars)) {
      text = text.replaceAll(`{${name}}`, value);
    }
  }
  return text;
}

/** True when this locale needs the Nastaliq face and RTL (§8.5). */
export function isRtl(locale: Locale): boolean {
  return locale === 'ur';
}

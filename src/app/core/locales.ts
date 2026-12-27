export const languages=[
  ['en-GB','English'],['fr-FR','Français'],['ar-TN','العربية'],
  ['es-ES','Español'],['de-DE','Deutsch'],['it-IT','Italiano'],['pt-PT','Português'],
  ['tr-TR','Türkçe'],['id-ID','Bahasa Indonesia'],['ms-MY','Bahasa Melayu'],
  ['ur-PK','اردو'],['fa-IR','فارسی'],['bn-BD','বাংলা'],['hi-IN','हिन्दी'],
  ['zh-CN','简体中文'],['ja-JP','日本語'],['ru-RU','Русский']
] as const;
export type Locale=typeof languages[number][0];
export const rtl=(code:Locale)=>/^(ar|fa|ur)-/.test(code);

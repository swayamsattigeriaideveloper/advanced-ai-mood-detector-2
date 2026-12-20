export interface LanguageOption {
  name: string;
  nativeName: string;
  code: string;
  region: string;
}

export const WORLD_LANGUAGES: LanguageOption[] = [
  { name: 'Auto-detect', nativeName: 'Any language', code: 'auto', region: 'Global' },
  { name: 'English', nativeName: 'English', code: 'en', region: 'Global' },
  { name: 'Spanish', nativeName: 'Español', code: 'es', region: 'Europe & Americas' },
  { name: 'French', nativeName: 'Français', code: 'fr', region: 'Europe & Africa' },
  { name: 'German', nativeName: 'Deutsch', code: 'de', region: 'Europe' },
  { name: 'Hindi', nativeName: 'हिन्दी', code: 'hi', region: 'South Asia' },
  { name: 'Kannada', nativeName: 'ಕನ್ನಡ', code: 'kn', region: 'South Asia' },
  { name: 'Tamil', nativeName: 'தமிழ்', code: 'ta', region: 'South Asia' },
  { name: 'Telugu', nativeName: 'తెలుగు', code: 'te', region: 'South Asia' },
  { name: 'Marathi', nativeName: 'मराठी', code: 'mr', region: 'South Asia' },
  { name: 'Bengali', nativeName: 'বাংলা', code: 'bn', region: 'South Asia' },
  { name: 'Gujarati', nativeName: 'ગુજરાતી', code: 'gu', region: 'South Asia' },
  { name: 'Malayalam', nativeName: 'മലയാളം', code: 'ml', region: 'South Asia' },
  { name: 'Punjabi', nativeName: 'ਪੰਜਾਬੀ', code: 'pa', region: 'South Asia' },
  { name: 'Urdu', nativeName: 'اردو', code: 'ur', region: 'South Asia' },
  { name: 'Mandarin Chinese', nativeName: '中文', code: 'zh', region: 'East Asia' },
  { name: 'Japanese', nativeName: '日本語', code: 'ja', region: 'East Asia' },
  { name: 'Korean', nativeName: '한국어', code: 'ko', region: 'East Asia' },
  { name: 'Arabic', nativeName: 'العربية', code: 'ar', region: 'Middle East & North Africa' },
  { name: 'Portuguese', nativeName: 'Português', code: 'pt', region: 'Americas & Europe' },
  { name: 'Italian', nativeName: 'Italiano', code: 'it', region: 'Europe' },
  { name: 'Russian', nativeName: 'Русский', code: 'ru', region: 'Eastern Europe' },
  { name: 'Turkish', nativeName: 'Türkçe', code: 'tr', region: 'Europe & Asia' },
  { name: 'Dutch', nativeName: 'Nederlands', code: 'nl', region: 'Europe' },
  { name: 'Polish', nativeName: 'Polski', code: 'pl', region: 'Europe' },
  { name: 'Swedish', nativeName: 'Svenska', code: 'sv', region: 'Europe' },
  { name: 'Norwegian', nativeName: 'Norsk', code: 'no', region: 'Europe' },
  { name: 'Danish', nativeName: 'Dansk', code: 'da', region: 'Europe' },
  { name: 'Finnish', nativeName: 'Suomi', code: 'fi', region: 'Europe' },
  { name: 'Greek', nativeName: 'Ελληνικά', code: 'el', region: 'Europe' },
  { name: 'Vietnamese', nativeName: 'Tiếng Việt', code: 'vi', region: 'Southeast Asia' },
  { name: 'Thai', nativeName: 'ไทย', code: 'th', region: 'Southeast Asia' },
  { name: 'Indonesian', nativeName: 'Bahasa Indonesia', code: 'id', region: 'Southeast Asia' },
  { name: 'Malay', nativeName: 'Bahasa Melayu', code: 'ms', region: 'Southeast Asia' },
  { name: 'Filipino', nativeName: 'Tagalog', code: 'tl', region: 'Southeast Asia' },
  { name: 'Swahili', nativeName: 'Kiswahili', code: 'sw', region: 'East Africa' },
  { name: 'Persian', nativeName: 'فارسی', code: 'fa', region: 'Middle East' },
  { name: 'Hebrew', nativeName: 'עברית', code: 'he', region: 'Middle East' },
  { name: 'Ukrainian', nativeName: 'Українська', code: 'uk', region: 'Eastern Europe' },
  { name: 'Czech', nativeName: 'Čeština', code: 'cs', region: 'Europe' },
  { name: 'Romanian', nativeName: 'Română', code: 'ro', region: 'Europe' },
  { name: 'Hungarian', nativeName: 'Magyar', code: 'hu', region: 'Europe' },
  { name: 'Nepali', nativeName: 'नेपाली', code: 'ne', region: 'South Asia' },
  { name: 'Sinhala', nativeName: 'සිංහල', code: 'si', region: 'South Asia' },
];

export function filterLanguages(query: string): LanguageOption[] {
  const q = query.trim().toLowerCase();
  if (!q) return WORLD_LANGUAGES;
  return WORLD_LANGUAGES.filter(
    (lang) =>
      lang.name.toLowerCase().includes(q) ||
      lang.nativeName.toLowerCase().includes(q) ||
      lang.code.toLowerCase().includes(q) ||
      lang.region.toLowerCase().includes(q)
  );
}

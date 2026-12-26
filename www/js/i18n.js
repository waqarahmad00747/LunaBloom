// Add a language by adding a dictionary; missing keys fall back to English
const I18n = (() => {
  const strings = { en: { home: 'Home', calendar: 'Calendar', log: 'Log', insights: 'Insights', settings: 'Settings',
    profile: 'Profile and cycle preferences', appearance: 'Appearance', reminders: 'Reminders', security: 'Privacy and security',
    backup: 'Backup and restore', learn: 'Health education', help: 'Help and FAQs', about: 'About LunaBloom', reset: 'Reset preferences', back: 'Back to Settings' } };
  let lang = 'en';
  return { t: key => strings[lang][key] ?? strings.en[key] ?? key, set: code => { if (strings[code]) lang = code; } };
})();

const CACHE = 'lunabloom-v0.27.0';
const FILES = ['./', 'index.html', 'manifest.json', 'css/variables.css', 'css/style.css', 'css/theme.css', 'js/database.js', 'js/navigation.js', 'js/app.js', 'js/autosave-button.js', 'js/labels.js', 'js/brand.js', 'js/themes.js', 'js/education.js', 'js/i18n.js', 'js/settings.js', 'js/backup.js', 'js/backup-tab.js', 'js/security.js', 'js/notifications.js', 'js/insights.js', 'js/mood.js', 'js/symptoms.js', 'js/tracking.js', 'js/calendar.js', 'js/calculations.js', 'js/dashboard.js', 'js/onboarding.js', 'assets/icons/icon.svg', 'assets/fonts/name.woff2', 'assets/fonts/name-ext.woff2'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== CACHE).map(n => caches.delete(n))))));
self.addEventListener('fetch', e => e.respondWith(caches.match(e.request).then(r => r || fetch(e.request))));

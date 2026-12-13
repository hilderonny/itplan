/**
 * Service worker: makes the app work offline.
 *
 * Strategy: on install, cache every file in FILES; serve requests
 * cache-first. On activate, delete caches of older versions.
 *
 * IMPORTANT for every change to the app:
 *   - increase CACHE_VERSION (otherwise users keep the old files)
 *   - add new files to FILES (otherwise they are missing offline)
 * tests/e2e.mjs checks that every app file is listed here.
 */
const CACHE_VERSION = 34;
const CACHE_NAME = `itplan-v${CACHE_VERSION}`;

// Paths relative to this file (works under any sub-path, e.g. /itplan/).
const FILES = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/app.css',
  'icons/icon.svg',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'js/app.js',
  'js/router.js',
  'js/settings.js',
  'js/util/download.js',
  'js/vendor/vue.esm-browser.prod.js',
  'js/data/schema.js',
  'js/data/db.js',
  'js/data/repository.js',
  'js/data/migration.js',
  'js/data/transfer.js',
  'js/data/integrity.js',
  'js/logic/ip.js',
  'js/logic/rack.js',
  'js/logic/bulk.js',
  'js/logic/mac.js',
  'js/logic/csv.js',
  'js/logic/zip.js',
  'js/logic/patchList.js',
  'js/logic/power.js',
  'js/export/netbox.js',
  'js/export/tables.js',
  'js/logic/pathTrace.js',
  'js/logic/rules.js',
  'js/logic/progress.js',
  'js/documents/blocks.js',
  'js/documents/rackSvg.js',
  'js/documents/technical.js',
  'js/documents/common.js',
  'js/documents/dependencyGraph.js',
  'js/documents/operations.js',
  'js/documents/security.js',
  'js/documents/organisation.js',
  'js/documents/acceptance.js',
  'js/documents/titles.js',
  'js/documents/networkDiagram.js',
  'js/help/index.js',
  'js/help/glossary.js',
  'js/help/pages/project.js',
  'js/help/pages/sites-rooms.js',
  'js/help/pages/racks.js',
  'js/help/pages/devices.js',
  'js/help/pages/ports.js',
  'js/help/pages/patch-panels.js',
  'js/help/pages/outlets.js',
  'js/help/pages/cabling.js',
  'js/help/pages/path-tracing.js',
  'js/help/pages/networks.js',
  'js/help/pages/ip-addresses.js',
  'js/help/pages/choice-lists.js',
  'js/help/pages/technical-documentation.js',
  'js/help/pages/progress.js',
  'js/help/pages/services.js',
  'js/help/pages/backups.js',
  'js/help/pages/monitoring.js',
  'js/help/pages/runbooks.js',
  'js/help/pages/permissions.js',
  'js/help/pages/emergency.js',
  'js/help/pages/contacts.js',
  'js/help/pages/contracts.js',
  'js/help/pages/documents.js',
  'js/help/pages/acceptance-tests.js',
  'js/help/pages/open-items.js',
  'js/help/pages/search.js',
  'js/help/pages/wlan.js',
  'js/help/pages/vpn.js',
  'js/help/pages/data-export.js',
  'js/help/pages/power.js',
  'js/help/pages/naming.js',
  'js/model/entities.js',
  'js/model/choices.js',
  'js/model/format.js',
  'js/model/projectContext.js',
  'js/model/search.js',
  'js/components/ProjectList.js',
  'js/components/ProjectForm.js',
  'js/components/DataTransfer.js',
  'js/components/ProjectLayout.js',
  'js/components/ProjectOverview.js',
  'js/components/EntityList.js',
  'js/components/EntityForm.js',
  'js/components/FieldInput.js',
  'js/components/ComboBox.js',
  'js/components/RackUnits.js',
  'js/components/ChoiceListEditor.js',
  'js/components/PortTable.js',
  'js/components/PowerTable.js',
  'js/components/PathView.js',
  'js/components/PathsPage.js',
  'js/components/HelpPanel.js',
  'js/components/HelpContent.js',
  'js/components/HelpPage.js',
  'js/components/PrintView.js',
  'js/components/ProgressPage.js',
  'js/components/SearchPage.js',
  'js/components/ExportPage.js',
];

self.addEventListener('install', (event) => {
  // cache: 'reload' bypasses the browser's HTTP cache (GitHub Pages: max-age=600).
  // Without it a new cache version could mix old and new files, which breaks
  // the ES module imports (e.g. "does not provide an export named …").
  const requests = FILES.map((file) => new Request(file, { cache: 'reload' }));
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(requests)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('itplan-') && k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    caches.match(event.request, { ignoreSearch: true }).then((cached) => cached ?? fetch(event.request)),
  );
});

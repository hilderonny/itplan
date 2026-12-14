/**
 * Minimal hash router. Hash routing keeps the server simple: it only
 * delivers index.html and never needs to know the page routes.
 *
 * Routes are matched in order (more specific patterns first); `:name`
 * segments become `route.params`. A query string after `?` becomes
 * `route.query` (used to preset fields, e.g. `#/project/1/item/room/new?siteId=2`).
 *
 * Usage in components: `route.name`, `route.params.id`, `route.query`,
 * `navigate('#/...')`, `link.item(projectId, store, id)`.
 */
import { reactive } from 'vue';

const ROUTES = [
  { name: 'projects', pattern: '/projects' },
  { name: 'projectNew', pattern: '/project/new' },
  { name: 'projectEdit', pattern: '/project/:id/edit' },
  { name: 'entityList', pattern: '/project/:id/list/:store' },
  { name: 'entityItem', pattern: '/project/:id/item/:store/:itemId' },
  { name: 'paths', pattern: '/project/:id/paths' },
  { name: 'progress', pattern: '/project/:id/progress' },
  { name: 'search', pattern: '/project/:id/search' },
  { name: 'dataExport', pattern: '/project/:id/export' },
  { name: 'project', pattern: '/project/:id' },
  { name: 'print', pattern: '/print/:id/:doc' },
  { name: 'choiceLists', pattern: '/lists' },
  { name: 'help', pattern: '/help' },
  { name: 'helpPage', pattern: '/help/:pageId' },
  { name: 'data', pattern: '/data' },
  { name: 'users', pattern: '/users' },
];

/** Route names that are shown inside the project frame (ProjectLayout). */
export const PROJECT_ROUTES = ['project', 'projectEdit', 'entityList', 'entityItem', 'paths', 'progress', 'search', 'dataExport'];

/** The current route (reactive). */
export const route = reactive({ name: 'projects', params: {}, query: {} });

function match(path) {
  const parts = path.split('/').filter(Boolean);
  for (const r of ROUTES) {
    const pattern = r.pattern.split('/').filter(Boolean);
    if (pattern.length !== parts.length) continue;
    const params = {};
    const ok = pattern.every((p, i) => {
      if (p.startsWith(':')) { params[p.slice(1)] = decodeURIComponent(parts[i]); return true; }
      return p === parts[i];
    });
    if (ok) return { name: r.name, params };
  }
  return { name: 'projects', params: {} };
}

function update() {
  const [path, queryString = ''] = (location.hash.replace(/^#/, '') || '/projects').split('?');
  const query = Object.fromEntries(new URLSearchParams(queryString));
  Object.assign(route, match(path), { query });
}

/** Changes the route, e.g. navigate('#/project/123'). */
export function navigate(hash) {
  location.hash = hash;
}

/** Builders for links, so URL shapes are defined in one place. */
export const link = {
  project: (projectId) => `#/project/${projectId}`,
  projectEdit: (projectId) => `#/project/${projectId}/edit`,
  list: (projectId, store, query) => `#/project/${projectId}/list/${store}${toQuery(query)}`,
  item: (projectId, store, itemId) => `#/project/${projectId}/item/${store}/${itemId}`,
  dataExport: (projectId) => `#/project/${projectId}/export`,
  search: (projectId, q) => `#/project/${projectId}/search${toQuery({ q })}`,
  progress: (projectId) => `#/project/${projectId}/progress`,
  print: (projectId, doc) => `#/print/${projectId}/${doc}`,
  paths: (projectId, query) => `#/project/${projectId}/paths${toQuery(query)}`,
  newItem: (projectId, store, query) => `#/project/${projectId}/item/${store}/new${toQuery(query)}`,
};

function toQuery(query) {
  const entries = Object.entries(query ?? {}).filter(([, v]) => v);
  return entries.length ? '?' + new URLSearchParams(entries).toString() : '';
}

window.addEventListener('hashchange', update);
update();

/**
 * Minimal hash router. Hash routing is used because the app is served
 * from a sub-path on GitHub Pages (/itplan/) without server rewrites.
 *
 * Routes are matched in order; `:name` segments become params.
 * Usage in components: `route.name`, `route.params.id`, `navigate('#/...')`.
 */
import { reactive } from 'vue';

const ROUTES = [
  { name: 'projects', pattern: '/projects' },
  { name: 'projectNew', pattern: '/project/new' },
  { name: 'project', pattern: '/project/:id' },
  { name: 'data', pattern: '/data' },
];

/** The current route (reactive). */
export const route = reactive({ name: 'projects', params: {} });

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
  const path = location.hash.replace(/^#/, '') || '/projects';
  Object.assign(route, match(path));
}

/** Changes the route, e.g. navigate('#/project/123'). */
export function navigate(hash) {
  location.hash = hash;
}

window.addEventListener('hashchange', update);
update();

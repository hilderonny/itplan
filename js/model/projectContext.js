/**
 * Project context: all data of the open project, loaded once by
 * ProjectLayout and shared with every page inside it via provide/inject.
 *
 * Pages read from `ctx.data` / `ctx.byId`, write through the repository
 * and then call `ctx.reload()` so every page sees the new state.
 *
 *   const ctx = useProject();     // inside a component below ProjectLayout
 *   ctx.data.room                 // all rooms of the project
 *   ctx.byId.get(id)              // any record of the project by id
 */
import { reactive, inject, provide } from 'vue';
import { loadProjectData } from '../data/repository.js';

const KEY = Symbol('projectContext');

/** Creates the context object (not yet loaded). */
export function createProjectContext() {
  const ctx = reactive({
    projectId: null,
    project: null,
    data: {},
    byId: new Map(),
    loaded: false,
    async load(projectId) {
      ctx.projectId = projectId;
      await ctx.reload();
    },
    async reload() {
      const data = await loadProjectData(ctx.projectId);
      const byId = new Map();
      for (const records of Object.values(data)) for (const r of records) byId.set(r.id, r);
      ctx.data = data;
      ctx.byId = byId;
      ctx.project = data.project[0] ?? null;
      ctx.loaded = true;
    },
  });
  return ctx;
}

/** Makes the context available to all child components. */
export function provideProject(ctx) {
  provide(KEY, ctx);
}

/** Returns the context of the surrounding ProjectLayout. */
export function useProject() {
  return inject(KEY);
}

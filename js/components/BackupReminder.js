/**
 * Banner that reminds the user to export a backup when data exists and
 * the last export is older than REMIND_AFTER_DAYS (or never happened).
 */
import { ref, computed, watch } from 'vue';
import { hasData } from '../data/repository.js';
import { settings } from '../settings.js';
import { route } from '../router.js';

const REMIND_AFTER_DAYS = 7;

export default {
  name: 'BackupReminder',
  setup() {
    const dataExists = ref(false);
    // Re-check on every navigation, since data may have been added.
    watch(() => [route.name, route.params.id], async () => { dataExists.value = await hasData(); }, { immediate: true });

    const visible = computed(() => {
      if (!dataExists.value) return false;
      if (!settings.lastExportAt) return true;
      const ageDays = (Date.now() - new Date(settings.lastExportAt).getTime()) / 86400000;
      return ageDays > REMIND_AFTER_DAYS;
    });

    return { visible, settings };
  },
  template: `
    <div v-if="visible" class="banner" role="status" data-test="backup-reminder">
      {{ settings.lastExportAt ? 'Der letzte Export ist älter als eine Woche.' : 'Es wurde noch keine Datensicherung exportiert.' }}
      Bitte unter <a href="#/data">Export / Import</a> sichern.
    </div>
  `,
};

/**
 * Page `#/users`: change the own password (everyone) and manage users
 * (administrators only: create, edit, delete).
 *
 * Rules: the server checks the role and refuses to delete oneself or
 * the last administrator; this page only shows its messages.
 */
import { ref, reactive, onMounted } from 'vue';
import { api } from '../data/api.js';
import { session, isAdmin } from '../data/session.js';
import HelpPanel from './HelpPanel.js';

const ROLE_LABELS = { admin: 'Administrator', author: 'Autor' };

function emptyUser() {
  return { id: null, name: '', displayName: '', role: 'author', password: '' };
}

export default {
  name: 'UserAdmin',
  components: { HelpPanel },
  setup() {
    const users = ref([]);
    const form = reactive(emptyUser());
    const own = reactive({ currentPassword: '', newPassword: '' });
    const message = ref('');
    const error = ref('');
    const ownMessage = ref('');
    const ownError = ref('');

    async function load() {
      if (isAdmin()) users.value = await api('GET', 'users');
    }

    function edit(u) {
      Object.assign(form, emptyUser(), u, { password: '' });
      message.value = '';
      error.value = '';
    }

    async function save() {
      error.value = '';
      message.value = '';
      try {
        const saved = await api('POST', 'users', { ...form });
        if (saved.id === session.user.id) session.user = saved;
        message.value = `Benutzer „${saved.name}“ gespeichert.`;
        Object.assign(form, emptyUser());
        await load();
      } catch (e) {
        error.value = e.message;
      }
    }

    async function remove(u) {
      if (!confirm(`Benutzer „${u.name}“ löschen?`)) return;
      error.value = '';
      try {
        await api('DELETE', `users/${encodeURIComponent(u.id)}`);
        message.value = `Benutzer „${u.name}“ gelöscht.`;
        await load();
      } catch (e) {
        error.value = e.message;
      }
    }

    async function changeOwn() {
      ownError.value = '';
      ownMessage.value = '';
      try {
        await api('POST', 'password', { ...own });
        own.currentPassword = '';
        own.newPassword = '';
        ownMessage.value = 'Passwort geändert.';
      } catch (e) {
        ownError.value = e.message;
      }
    }

    onMounted(load);
    return { session, isAdmin, users, form, own, message, error, ownMessage, ownError, roles: ROLE_LABELS, edit, save, remove, changeOwn, emptyUser };
  },
  template: `
    <section data-test="user-admin">
      <h1>Benutzer</h1>
      <HelpPanel help-id="users" />
      <p>Angemeldet als <strong>{{ session.user.displayName }}</strong> ({{ session.user.name }}, {{ roles[session.user.role] }}).</p>

      <form class="form card" @submit.prevent="changeOwn" data-test="own-password">
        <h2>Eigenes Passwort ändern</h2>
        <div class="row">
          <label>Bisheriges Passwort <input v-model="own.currentPassword" type="password" name="currentPassword" autocomplete="current-password" required></label>
          <label>Neues Passwort <input v-model="own.newPassword" type="password" name="newPassword" autocomplete="new-password" minlength="8" required></label>
        </div>
        <p v-if="ownError" class="message error">{{ ownError }}</p>
        <p v-if="ownMessage" class="message ok">{{ ownMessage }}</p>
        <button type="submit">Passwort ändern</button>
      </form>

      <template v-if="isAdmin()">
        <table class="list" data-test="user-table">
          <thead><tr><th>Benutzername</th><th>Name</th><th>Rolle</th><th></th></tr></thead>
          <tbody>
            <tr v-for="u in users" :key="u.id" :data-test="'user-' + u.name">
              <td>{{ u.name }}</td><td>{{ u.displayName }}</td><td>{{ roles[u.role] }}</td>
              <td>
                <button type="button" @click="edit(u)">Bearbeiten</button>
                <button type="button" v-if="u.id !== session.user.id" @click="remove(u)">Löschen</button>
              </td>
            </tr>
          </tbody>
        </table>

        <form class="form card" @submit.prevent="save" data-test="user-form">
          <h2>{{ form.id ? 'Benutzer bearbeiten' : 'Neuer Benutzer' }}</h2>
          <div class="row">
            <label>Benutzername * <input v-model="form.name" name="name" autocomplete="off" required></label>
            <label>Vollständiger Name * <input v-model="form.displayName" name="displayName" required></label>
          </div>
          <div class="row">
            <label>Rolle
              <select v-model="form.role" name="role">
                <option v-for="(label, value) in roles" :key="value" :value="value">{{ label }}</option>
              </select>
            </label>
            <label>{{ form.id ? 'Neues Passwort (leer = unverändert)' : 'Passwort *' }}
              <input v-model="form.password" type="password" name="password" autocomplete="new-password" :required="!form.id">
            </label>
          </div>
          <p v-if="error" class="message error" data-test="user-error">{{ error }}</p>
          <p v-if="message" class="message ok" data-test="user-message">{{ message }}</p>
          <button type="submit" class="primary">Speichern</button>
          <button type="button" v-if="form.id" @click="edit(emptyUser())">Abbrechen</button>
        </form>
      </template>
    </section>
  `,
};

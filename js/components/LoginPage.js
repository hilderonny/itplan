/**
 * Login form, shown instead of the app while nobody is logged in.
 */
import { ref } from 'vue';
import { login } from '../data/session.js';

export default {
  name: 'LoginPage',
  setup() {
    const name = ref('');
    const password = ref('');
    const error = ref('');
    const busy = ref(false);

    async function submit() {
      error.value = '';
      busy.value = true;
      try {
        await login(name.value.trim(), password.value);
      } catch (e) {
        error.value = e.message;
        password.value = '';
      }
      busy.value = false;
    }
    return { name, password, error, busy, submit };
  },
  template: `
    <section class="login">
      <form class="form card" @submit.prevent="submit" data-test="login-form">
        <h1>Anmelden</h1>
        <label>Benutzername <input v-model="name" name="username" autocomplete="username" required autofocus></label>
        <label>Passwort <input v-model="password" name="password" type="password" autocomplete="current-password" required></label>
        <p v-if="error" class="message error" data-test="login-error">{{ error }}</p>
        <button type="submit" class="primary" :disabled="busy">Anmelden</button>
      </form>
    </section>
  `,
};

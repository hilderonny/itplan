/**
 * Renders one help page in the uniform structure of the spec:
 * Worum geht es? · Wann brauche ich das? · Was gehört hinein? ·
 * Benennung und Abkürzungen (optional) · Beispiel ·
 * Häufige Fehler · Weiterführend. Used by HelpPanel and HelpPage.
 * The example is trusted static HTML from js/help/pages/.
 */
export default {
  name: 'HelpContent',
  props: { page: Object },
  template: `
    <div class="help-content">
      <h3>Worum geht es?</h3>
      <p>{{ page.what }}</p>
      <template v-if="page.when?.length">
        <h3>Wann brauche ich das?</h3>
        <ul><li v-for="t in page.when" :key="t">{{ t }}</li></ul>
      </template>
      <template v-if="page.content?.length">
        <h3>Was gehört hinein?</h3>
        <ul class="checklist"><li v-for="t in page.content" :key="t">{{ t }}</li></ul>
      </template>
      <template v-if="page.naming?.length">
        <h3>Benennung und Abkürzungen</h3>
        <ul class="naming"><li v-for="t in page.naming" :key="t">{{ t }}</li></ul>
        <p v-if="page.id !== 'naming'" class="meta"><a href="#/help/naming">Überblick: Namensschema und Beschriftung</a></p>
      </template>
      <template v-if="page.example">
        <h3>Beispiel</h3>
        <div class="help-example" v-html="page.example"></div>
      </template>
      <template v-if="page.mistakes?.length">
        <h3>Häufige Fehler</h3>
        <ul><li v-for="t in page.mistakes" :key="t">{{ t }}</li></ul>
      </template>
      <template v-if="page.further?.length">
        <h3>Weiterführend</h3>
        <ul><li v-for="t in page.further" :key="t">{{ t }}</li></ul>
      </template>
    </div>
  `,
};

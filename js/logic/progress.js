/**
 * Progress calculation (spec „Fortschritt“): combines the rule results
 * (rules.js) with accepted findings and manual tasks into a percentage
 * and a traffic light per document area and for the whole project.
 * Pure functions, testable in Node.
 *
 * Percentage per area = (checked objects without open finding + done tasks)
 *                       / (checked objects + tasks)
 * Project total = average of the areas that have checks or tasks (so a
 *                 large inventory does not hide unfinished areas).
 * Traffic light: red    = open error (Fehler)
 *                yellow = open warning or unfinished task
 *                green  = nothing of the above (hints are allowed)
 *                none   = area has neither rules with objects nor tasks
 * Accepted findings count as resolved.
 */

/** Document areas (spec „Abgedeckte Dokumentbereiche“). */
export const AREAS = [
  { id: 'technical', label: 'Technische Dokumentation' },
  { id: 'operations', label: 'Betriebshandbuch' },
  { id: 'security', label: 'Sicherheit und Notfall' },
  { id: 'organisation', label: 'Organisatorisches' },
  { id: 'acceptance', label: 'Abnahme und Abschluss' },
];

export const SEVERITIES = {
  error: { label: 'Fehler', rank: 3 },
  warning: { label: 'Warnung', rank: 2 },
  hint: { label: 'Hinweis', rank: 1 },
};

/** Status of a manual task (same values as open items). */
export const TASK_STATUS = [
  { value: 'open', label: 'offen' },
  { value: 'inProgress', label: 'in Arbeit' },
  { value: 'done', label: 'erledigt' },
];

/** Predefined checklist, created for every new project (spec „Manuelle Aufgaben“). */
export const DEFAULT_TASKS = [
  { area: 'technical', description: 'Technische Dokumentation geprüft und freigegeben' },
  { area: 'technical', description: 'Beschriftung vor Ort mit der Dokumentation abgeglichen' },
  { area: 'operations', description: 'Betriebshandbuch an den Betrieb übergeben' },
  { area: 'operations', description: 'Schulung Betriebspersonal durchgeführt' },
  { area: 'security', description: 'Zugangsdaten im Passwortsafe hinterlegt' },
  { area: 'security', description: 'Notfallkonzept mit dem Betrieb abgestimmt' },
  { area: 'organisation', description: 'Kontakt- und Eskalationsliste abgestimmt' },
  { area: 'organisation', description: 'Wartungs- und Supportverträge an den Betrieb übergeben' },
  { area: 'acceptance', description: 'Abnahmetests durchgeführt und dokumentiert' },
  { area: 'acceptance', description: 'Übergabeprotokoll unterschrieben' },
];

/** Key that links a finding to its acceptance record. */
export function findingKey(ruleId, refType, refId) {
  return `${ruleId}|${refType}|${refId}`;
}

/**
 * @param {{rule, checked, findings}[]} results from evaluateRules
 * @param {object[]} acceptances findingAcceptance records
 * @param {object[]} tasks task records
 * @returns {{areas: object[], total: object, findings: object[]}}
 *   findings: all findings flattened with { rule, area, severity, accepted, acceptance }
 */
export function computeProgress(results, acceptances = [], tasks = []) {
  const accepted = new Map(acceptances.map((a) => [findingKey(a.ruleId, a.refType, a.refId), a]));
  const findings = results.flatMap(({ rule, findings: list }) => list.map((f) => {
    const acceptance = accepted.get(findingKey(rule.id, f.refType, f.refId)) ?? null;
    return { ...f, rule, area: rule.area, severity: rule.severity, accepted: !!acceptance, acceptance };
  }));

  const areas = AREAS.map((area) => {
    const areaResults = results.filter((r) => r.rule.area === area.id);
    const areaFindings = findings.filter((f) => f.area === area.id);
    const open = areaFindings.filter((f) => !f.accepted);
    const areaTasks = tasks.filter((t) => t.area === area.id);
    const done = areaTasks.filter((t) => t.status === 'done').length;
    const checked = areaResults.reduce((sum, r) => sum + r.checked, 0);
    const passed = Math.max(0, checked - open.length);
    return summarize(area, { checked, passed, tasksTotal: areaTasks.length, tasksDone: done, open });
  });

  const totalOpen = findings.filter((f) => !f.accepted);
  const total = summarize({ id: 'all', label: 'Gesamtprojekt' }, {
    checked: areas.reduce((s, a) => s + a.checked, 0),
    passed: areas.reduce((s, a) => s + a.passed, 0),
    tasksTotal: tasks.length,
    tasksDone: tasks.filter((t) => t.status === 'done').length,
    open: totalOpen,
  });
  const rated = areas.filter((a) => a.percent !== null);
  total.percent = rated.length ? Math.round(rated.reduce((s, a) => s + a.percent, 0) / rated.length) : null;
  return { areas, total, findings };
}

function summarize(area, { checked, passed, tasksTotal, tasksDone, open }) {
  const items = checked + tasksTotal;
  const errors = open.filter((f) => f.severity === 'error').length;
  const warnings = open.filter((f) => f.severity === 'warning').length;
  const hints = open.filter((f) => f.severity === 'hint').length;
  let light = 'green';
  if (items === 0) light = 'none';
  else if (errors) light = 'red';
  else if (warnings || tasksDone < tasksTotal) light = 'yellow';
  return {
    ...area, checked, passed, tasksTotal, tasksDone, errors, warnings, hints, light,
    percent: items ? Math.round((100 * (passed + tasksDone)) / items) : null,
  };
}

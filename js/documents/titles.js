/**
 * Display names of records for documents (pure, no dependency on the UI
 * entity definitions). Mirrors the `title` functions of js/model/entities.js
 * for the stores that can be referenced polymorphically.
 */
const LABEL = {
  device: 'Gerät', service: 'Dienst', site: 'Standort', room: 'Raum', rack: 'Rack', patchPanel: 'Patchfeld', outlet: 'Dose',
  network: 'Netz', backupJob: 'Backup', monitoringCheck: 'Monitoring', runbook: 'Runbook', permission: 'Berechtigung',
  emergencyScenario: 'Notfallszenario', contract: 'Vertrag', acceptanceTest: 'Test', contact: 'Kontakt', wlan: 'WLAN', vpn: 'VPN',
};

/** "Dienst Dateiserver", "Test Restore Dateiserver", "Rack RK-01" … */
export function titleOfRecord(store, record, byId) {
  if (!record) return '';
  let title = record.name ?? record.ssid ?? record.title ?? record.subject ?? record.role ?? record.address ?? '';
  if (store === 'backupJob' || store === 'monitoringCheck' || store === 'permission') {
    const target = byId?.get(record.refId);
    if (target) title = `${title ? `${title} – ` : ''}${target.name}`;
  }
  return `${LABEL[store] ?? ''} ${title}`.trim();
}

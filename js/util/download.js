/**
 * Offers a JS object as a JSON file download (no server involved).
 * @param {object} object
 * @param {string} fileName
 */
export function downloadJson(object, fileName) {
  const blob = new Blob([JSON.stringify(object, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

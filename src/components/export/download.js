// Saves a Blob as a file download. Browser-only (uses the DOM), which is why it sits in
// components/export/ and not in the pure src/lib/export/ folder.

/**
 * Starts a download of `blob` under the name `fileName`: makes a temporary object URL, clicks a
 * hidden `<a download>` link, then revokes the URL so the memory is freed.
 *
 * @param {Blob} blob
 * @param {string} fileName - the name the browser offers to save it as
 */
export function downloadBlob(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Revoke on the next turn of the event loop: some browsers read the URL just after the click.
  setTimeout(function revoke() {
    URL.revokeObjectURL(url);
  }, 0);
}

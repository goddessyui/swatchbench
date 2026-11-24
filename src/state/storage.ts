/* Asking the browser to keep Swatchbench's storage. Browsers may clear a site's data when space
   runs low, and Safari (and every browser on iPhone and iPad) clears it after about seven days
   of use without a visit, unless the site is on the Home Screen. A persisted site is exempt from
   the first, and in Chrome, Edge, and Firefox it keeps palettes safe. Asked once, on the first
   save, so the request follows something the visitor chose to keep. */
let asked = false

export async function keepStorage(): Promise<void> {
  if (asked) return
  asked = true
  try {
    if (!navigator.storage?.persist || (await navigator.storage.persisted())) return
    await navigator.storage.persist()
  } catch { /* not supported, or the browser declined: the backup reminder still covers it */ }
}

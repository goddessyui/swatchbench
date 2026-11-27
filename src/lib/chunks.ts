/* Loading a part of the app on demand (Theory, Mockups, Image, the footer pages). After a deploy,
   a tab that was already open still asks for the previous build's files, which may be gone: the
   download fails. Reloading the page fixes that, since a fresh page names the current files, so
   it is done once, automatically. If this page was itself just reloaded, the cause is something
   a reload doesn't fix (offline without a saved copy), and the error is passed on to show.
   How the page was loaded comes from the browser, so nothing is stored to remember the reload. */
interface Env { navType: () => string | undefined; reload: () => void }

const browser: Env = {
  navType: () => (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined)?.type,
  reload: () => location.reload(),
}

export function loadOrReload<T>(load: () => Promise<T>, env: Env = browser): Promise<T> {
  return load().catch((e: unknown) => {
    if (env.navType() === 'reload') throw e
    env.reload()
    // The page is about to go: stay pending, so no error flashes first.
    return new Promise<T>(() => {})
  })
}

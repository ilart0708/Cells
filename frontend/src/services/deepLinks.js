import { isNative, PUBLIC_SITE_URL } from '../platform'

// Android App Links: when someone scans a QR code or taps an invitation or story link and the app is installed,
// Android opens the app with that address (see AndroidManifest.xml). The app still shows its own page, so here we
// turn the address into an in-app route. Nothing happens on the website.
//
// Only our own site and these two paths are accepted; anything else is ignored. An invitation token lives in the
// "#token=..." part, which we pass on untouched (AcceptInvitationView reads it, then removes it from the history).
// A Capacitor plugin is a proxy object: import it where it is used and never return it from an async function.

const ALLOWED = [/^\/accept-invitation\/?$/, /^\/s\/[A-Za-z0-9_-]{1,128}\/?$/]

/** Turns a full link into an in-app route, or null when it is not one of ours. Exported for reuse and checks. */
export function routeFromUrl(url, siteUrl = PUBLIC_SITE_URL) {
  try {
    const link = new URL(url)
    const site = new URL(siteUrl)
    if (link.protocol !== 'https:' || link.host !== site.host) return null
    if (!ALLOWED.some((pattern) => pattern.test(link.pathname))) return null
    return { path: link.pathname.replace(/\/$/, ''), hash: link.hash }
  } catch {
    return null
  }
}

let started = false
let lastHandled = ''

export async function startDeepLinks(navigate) {
  if (!isNative || started) return
  started = true

  function handle(url) {
    // The phone can report the same launch link twice (launch event plus getLaunchUrl): act once.
    if (!url || url === lastHandled) return
    const target = routeFromUrl(url)
    if (!target) return
    lastHandled = url
    navigate(target)
  }

  try {
    const { App } = await import('@capacitor/app')
    await App.addListener('appUrlOpen', ({ url }) => handle(url))
    const launch = await App.getLaunchUrl()
    handle(launch?.url)
  } catch (error) {
    console.warn('Could not start link handling.', error?.message ?? error)
  }
}

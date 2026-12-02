import { SystemBars, SystemBarsStyle } from '@capacitor/core'
import { isNative } from '../platform'

/**
 * App only: keeps the phone's status bar and its back / home / recent buttons readable on every screen.
 *
 * Capacitor decides the icon colour from the phone's own dark mode, not from what the app draws, so on a phone
 * set to dark mode the buttons came out light on our white screens and were almost invisible.
 *
 * Every public page (login, create your group, invitation, privacy, shared story) sits on the navy backdrop and
 * needs LIGHT icons. Every signed-in page has a white header and bottom bar and needs DARK icons.
 * (In Capacitor's naming, Style.Dark means "light icons for a dark background".)
 */
export function startSystemBars(router) {
  if (!isNative) return

  router.afterEach((to) => {
    const style = to.meta.public ? SystemBarsStyle.Dark : SystemBarsStyle.Light
    // A failure here only costs icon colour, so never let it surface as an error screen.
    SystemBars.setStyle({ style }).catch(() => {})
  })
}

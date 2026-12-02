import { isNative } from '../platform'
import { secureGet, secureSet, secureRemove } from './secureStore'

// "Remember my email": saves ONLY the email address, so the person does not retype it on the sign-in page.
// The password is never stored by the app. On the phone, Android (or the person's password manager) can offer to
// save and fill it through the standard autofill fields on the login form.
// Phone: Android Keystore via secureStore. Website: localStorage (wrapped, because it can be blocked).

const KEY = 'cells_remembered_email'
const MAX_LENGTH = 254

export async function loadRememberedEmail() {
  try {
    const value = isNative ? await secureGet(KEY) : window.localStorage.getItem(KEY)
    return typeof value === 'string' ? value.slice(0, MAX_LENGTH) : ''
  } catch {
    return ''
  }
}

export async function saveRememberedEmail(email) {
  const value = String(email ?? '').trim().slice(0, MAX_LENGTH)
  if (!value) return
  try {
    if (isNative) await secureSet(KEY, value)
    else window.localStorage.setItem(KEY, value)
  } catch {
    // Remembering is a convenience; never block signing in.
  }
}

export async function clearRememberedEmail() {
  try {
    if (isNative) await secureRemove(KEY)
    else window.localStorage.removeItem(KEY)
  } catch {
    // Nothing to clear or storage unavailable.
  }
}

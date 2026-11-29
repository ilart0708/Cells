import { ref } from 'vue'

/**
 * When a screen is showing a saved copy because the server could not be reached (or was slow to answer), this holds the
 * time the copy was saved. It goes back to null as soon as any request is answered by the server again.
 */
export const savedCopyFrom = ref(null)

export function markSavedCopy(savedAtMs) {
  savedCopyFrom.value = savedAtMs
}

export function markLive() {
  if (savedCopyFrom.value !== null) savedCopyFrom.value = null
}

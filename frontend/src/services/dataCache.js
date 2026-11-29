// A small cache for the screens a leader or a member opens again and again (room lists, history, passages).
//
// What it does for the person: screens open instantly while the data is fresh, and a saved copy is shown when the
// connection drops or the free server is slow to wake up.
//
// Privacy rules (set by the owner, 29 Nov 2026):
//  - Only leaders and members. Administrator and pastor data is never kept (the explicit list below simply does not
//    contain their endpoints).
//  - Only the endpoints listed here. Answer text (submissions, the member's own answer on the participation screen,
//    reactions, reports, guidance) is NOT listed, so it is never saved on the device. Tokens never come near this file.
//  - Entries are stored per user id, wiped on logout, and any other person's entries are wiped on login.
//  - Any successful write (create, edit, delete) throws the saved copies away, so a screen never shows a stale result
//    of the person's own action.
//
// Storage: memory plus localStorage (it works the same on the website and inside the Android WebView). Every storage
// call is wrapped, because storage can be blocked, full or empty.

const PREFIX = 'cells:cache:v1:'
const MAX_ENTRIES = 80
const MAX_ENTRY_CHARS = 250_000

const SECOND = 1000
const FRESH = 30 * SECOND // slow-changing screens are reused without asking the server for this long
const DAY = 24 * 60 * 60 * SECOND

// [pattern, freshMs]. freshMs 0 means "live": always ask the server first; the saved copy is only a fallback.
const END = '(?:\\?.*)?$'
const RULES = {
  LEADER: [
    [new RegExp('^/leader/rooms' + END), FRESH],
    [/^\/leader\/rooms\/\d+$/, FRESH],
    [new RegExp('^/leader/rooms/\\d+/devotions' + END), FRESH],
    [/^\/leader\/rooms\/\d+\/devotions\/\d+$/, FRESH],
    [/^\/bible\/books$/, DAY],
    [/^\/leader\/dashboard$/, 0],
    [/^\/leader\/rooms\/\d+\/members$/, 0],
    [/^\/leader\/rooms\/\d+\/participation\/today$/, 0],
  ],
  MEMBER: [
    [/^\/member\/rooms$/, FRESH],
    [/^\/member\/rooms\/\d+$/, FRESH],
    [/^\/member\/experience$/, FRESH],
    [/^\/member\/participation\/summary$/, FRESH],
    [new RegExp('^/member/rooms/\\d+/history' + END), FRESH],
    [new RegExp('^/member/rooms/\\d+/devotions' + END), FRESH],
    [/^\/member\/rooms\/\d+\/devotions\/\d+$/, FRESH],
    [/^\/member\/rooms\/\d+\/devotions\/today$/, 0],
  ],
}

const memory = new Map() // key -> { t, s } where s is the JSON text (a fresh object is parsed on every read)

function keyOf(userId, path) {
  return `${PREFIX}${userId}:${path}`
}

function storage() {
  try {
    return globalThis.localStorage ?? null
  } catch {
    return null
  }
}

/** How long a saved copy counts as fresh (ms; 0 = live screen), or null when this request must never be cached. */
export function cachePolicy(user, path) {
  const rules = user && RULES[user.role]
  if (!rules || user.id == null) return null
  const hit = rules.find(([pattern]) => pattern.test(path))
  return hit ? hit[1] : null
}

/** { t, data } or null. t is when the copy was saved (ms). */
export function readCache(user, path) {
  const key = keyOf(user.id, path)
  let entry = memory.get(key)
  if (!entry) {
    try {
      const raw = storage()?.getItem(key)
      if (raw) {
        entry = JSON.parse(raw)
        if (typeof entry?.t !== 'number' || typeof entry?.s !== 'string') entry = null
        else memory.set(key, entry)
      }
    } catch {
      entry = null
    }
  }
  if (!entry) return null
  try {
    return { t: entry.t, data: JSON.parse(entry.s) }
  } catch {
    return null
  }
}

export function writeCache(user, path, data) {
  let text
  try {
    text = JSON.stringify(data)
  } catch {
    return
  }
  if (text === undefined || text.length > MAX_ENTRY_CHARS) return
  const key = keyOf(user.id, path)
  const entry = { t: Date.now(), s: text }
  memory.set(key, entry)
  try {
    const store = storage()
    if (!store) return
    store.setItem(key, JSON.stringify(entry))
    trim(store, `${PREFIX}${user.id}:`)
  } catch {
    // storage full or blocked: the in-memory copy still works for this visit
  }
}

// Keeps the newest MAX_ENTRIES entries of one user.
function trim(store, prefix) {
  const found = []
  for (let i = 0; i < store.length; i++) {
    const key = store.key(i)
    if (key && key.startsWith(prefix)) found.push(key)
  }
  if (found.length <= MAX_ENTRIES) return
  const dated = found.map((key) => {
    let t = 0
    try {
      t = JSON.parse(store.getItem(key)).t || 0
    } catch {
      // unreadable entry: treat as oldest
    }
    return { key, t }
  })
  dated.sort((a, b) => a.t - b.t)
  for (const { key } of dated.slice(0, found.length - MAX_ENTRIES)) {
    memory.delete(key)
    store.removeItem(key)
  }
}

function removeWhere(test) {
  for (const key of [...memory.keys()]) if (test(key)) memory.delete(key)
  const store = storage()
  if (!store) return
  try {
    const doomed = []
    for (let i = 0; i < store.length; i++) {
      const key = store.key(i)
      if (key && key.startsWith(PREFIX) && test(key)) doomed.push(key)
    }
    doomed.forEach((key) => store.removeItem(key))
  } catch {
    // nothing more to do
  }
}

/** After any successful write: drop this person's saved copies so no screen shows a result older than their action. */
export function clearAfterWrite(user) {
  if (!user || user.id == null) return
  const prefix = `${PREFIX}${user.id}:`
  // The Bible book list never changes, so it can stay.
  removeWhere((key) => key.startsWith(prefix) && !key.endsWith(':/bible/books'))
}

/** On logout or when the session is gone: nothing of this device's saved data may outlive the person's session. */
export function clearAllCachedData() {
  removeWhere(() => true)
}

/** On login: remove everyone else's saved copies (a shared phone must never show the previous person's rooms). */
export function purgeOtherUsers(userId) {
  const prefix = `${PREFIX}${userId}:`
  removeWhere((key) => !key.startsWith(prefix))
}

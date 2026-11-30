/** "John 3", "John 3:16" or "John 3:16–18". The server builds the saved reference; this one drives the live preview. */
export function buildReference(bookName, chapter, verseStart, verseEnd) {
  if (!bookName) return ''
  if (!chapter) return bookName
  if (!verseStart) return `${bookName} ${chapter}`
  if (!verseEnd || verseEnd === verseStart) return `${bookName} ${chapter}:${verseStart}`
  return `${bookName} ${chapter}:${verseStart}\u2013${verseEnd}`
}

/**
 * A link to read the passage on a free website. The app shows the reference only, never the text.
 * Pass a version such as 'NIV' to open that translation (the shared story page does).
 */
export function readOnlineUrl(reference, version = '') {
  const search = reference.replaceAll('\u2013', '-')
  const suffix = version ? `&version=${encodeURIComponent(version)}` : ''
  return `https://www.biblegateway.com/passage/?search=${encodeURIComponent(search)}${suffix}`
}

import { PUBLIC_SITE_URL } from '../platform'
import { rawRequest, request } from './http'

// Sharing a shared answer outside CELLS (an anonymous image story and a public page).

/** Turns "Allow sharing outside CELLS" on or off for my own answer. Returns { allowSharing, shareToken }. */
export const setSharing = (roomId, submissionId, allow) =>
  request(`/member/rooms/${roomId}/submissions/${submissionId}/sharing`, { method: allow ? 'PUT' : 'DELETE' })

/** The page behind a story's QR code. No sign-in: { reference, takeaway, content, highlights }. 404 if it is no longer shared. */
export const getPublicStory = (token) => rawRequest(`/public/shared/${encodeURIComponent(token)}`)

/** The address the QR code points to. It always uses the website's address, also inside the app. */
export const storyUrl = (token) => `${PUBLIC_SITE_URL}/s/${token}`

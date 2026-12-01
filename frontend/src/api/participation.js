import { request } from './http'

// Scoped to the logged-in member by the backend (the id comes from the token).

// Today's devotion, my status, and everyone's status in participation order
export const getParticipationBoard = (roomId) => request(`/member/rooms/${roomId}/participation/today`)

// takeaway (one line) and highlights ([{ start, end }] inside content) are optional.
export const submitUnderstanding = (roomId, devotionId, content, takeaway = '', highlights = [], allowSharing = false) =>
  request(`/member/rooms/${roomId}/devotions/${devotionId}/submissions`, {
    method: 'POST',
    body: { content, takeaway: takeaway || null, highlights, allowSharing },
  })

// "Fix a mistake": change my own answer during the first minutes after sharing it (see editSecondsLeft on my answer).
// Returns my answer. Reactions to selected parts are cleared if the text changed.
export const editSubmission = (roomId, submissionId, content, takeaway = '', highlights = []) =>
  request(`/member/rooms/${roomId}/submissions/${submissionId}`, {
    method: 'PUT',
    body: { content, takeaway: takeaway || null, highlights },
  })

// { unlocked, lockedMessage, submittedCount, submissions }. While locked there is no text, only the count.
export const getRoomAnswers = (roomId, devotionId) =>
  request(`/member/rooms/${roomId}/devotions/${devotionId}/submissions`)

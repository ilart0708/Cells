import { request } from './http'

// React to a shared answer. One reaction per person; the answer is the summary
// { counts: { AMEN, ENCOURAGED, HELPFUL, PRAYING }, mine } for that answer.
// role is 'member' or 'leader' (the leader reacts in their own room).
export const reactToAnswer = (role, roomId, submissionId, type) =>
  request(`/${role}/rooms/${roomId}/submissions/${submissionId}/reaction`, {
    method: 'PUT',
    body: { type },
  })

export const clearReaction = (role, roomId, submissionId) =>
  request(`/${role}/rooms/${roomId}/submissions/${submissionId}/reaction`, { method: 'DELETE' })

// React to a selected passage of someone's answer. start (included) and end (excluded) are character positions in
// the answer text. Every call returns the answer's passages:
// [{ start, end, counts: { AMEN, ENCOURAGED, HELPFUL, PRAYING }, mine }]. Members only; nobody's name is returned.
const passagesPath = (roomId, submissionId) => `/member/rooms/${roomId}/submissions/${submissionId}/passage-reactions`

export const getPassageReactions = (roomId, submissionId) => request(passagesPath(roomId, submissionId))

export const reactToPassage = (roomId, submissionId, start, end, type) =>
  request(passagesPath(roomId, submissionId), { method: 'PUT', body: { start, end, type } })

export const clearPassageReaction = (roomId, submissionId, start, end) =>
  request(`${passagesPath(roomId, submissionId)}?start=${start}&end=${end}`, { method: 'DELETE' })

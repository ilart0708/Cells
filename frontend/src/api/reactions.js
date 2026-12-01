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
// role is 'member' or 'leader' (the leader reacts in their own room; their answers list already carries the passages).
const passagesPath = (role, roomId, submissionId) => `/${role}/rooms/${roomId}/submissions/${submissionId}/passage-reactions`

export const getPassageReactions = (roomId, submissionId) => request(passagesPath('member', roomId, submissionId))

export const reactToPassage = (role, roomId, submissionId, start, end, type) =>
  request(passagesPath(role, roomId, submissionId), { method: 'PUT', body: { start, end, type } })

export const clearPassageReaction = (role, roomId, submissionId, start, end) =>
  request(`${passagesPath(role, roomId, submissionId)}?start=${start}&end=${end}`, { method: 'DELETE' })

// Leader: the parts of this devotion's answers that were reacted to most (up to 5), for writing the group summary.
// [{ submissionId, authorName, text, total, counts: { AMEN, ENCOURAGED, HELPFUL, PRAYING } }]; never who reacted.
export const getMostReacted = (roomId, devotionId) =>
  request(`/leader/rooms/${roomId}/devotions/${devotionId}/most-reacted`)

import { request } from './http'

// Everything here is scoped to the logged-in leader by the backend (the id comes from the token).

// Today's devotion and everyone's status, with email and account status
export const getLeaderBoard = (roomId) => request(`/leader/rooms/${roomId}/participation/today`)

// "Exempt for Today" on. Granting twice is harmless.
export const exemptMember = (roomId, memberId) =>
  request(`/leader/rooms/${roomId}/members/${memberId}/exemption`, { method: 'PUT' })

// "Exempt for Today" off. Removing twice is harmless.
export const removeExemption = (roomId, memberId) =>
  request(`/leader/rooms/${roomId}/members/${memberId}/exemption`, { method: 'DELETE' })

// { devotion, submissions }: every answer to one devotion, oldest first
export const getDevotionAnswers = (roomId, devotionId) =>
  request(`/leader/rooms/${roomId}/devotions/${devotionId}/submissions`)

// { rooms: [{ room, board | null }], hasMore }: every active room (up to 20) with today's board, in one call
export const getLeaderDashboard = () => request('/leader/dashboard')

// The time of day (platform time zone, "HH:mm") when I am told that the line is stuck, or null when it is off.
export const getNudgeTime = (roomId) => request(`/leader/rooms/${roomId}/nudge-time`)

// Send { time: "18:00" } to change it, or { time: null } to turn it off. Returns { time }.
export const setNudgeTime = (roomId, time) =>
  request(`/leader/rooms/${roomId}/nudge-time`, { method: 'PUT', body: { time } })

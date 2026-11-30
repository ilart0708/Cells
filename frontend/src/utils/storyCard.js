// Draws the shareable story card (1080 x 1920, the Instagram / Facebook story size) on a canvas, in the browser.
// Nothing is uploaded or stored: the image exists only on the device that makes it.
//
// What is on the card: the CELLS logo, the Bible passage (reference only, with "NIV": the Bible text itself is never
// shown), the key takeaway and the answer with its highlights, "ישוע המלך" (Jesus is King) and the closing line.
// What is never on it: a name, a room, a church or a leader.
// If the whole answer does not fit, the text is cut at a sentence and, when a link is given, a QR code "See full story"
// opens the public page with all of it.
//
// Look: the CELLS Design System Guide (navy backdrop, gold accents, Montserrat for headings, Inter for text, gold-50
// panel for the written words). Story apps cover the top and bottom of the picture with their own buttons, so
// everything stays inside the safe area (250 px from the top and bottom).

import { drawQr } from './qr'

export const STORY_WIDTH = 1080
export const STORY_HEIGHT = 1920

const SAFE_TOP = 250
const SAFE_BOTTOM = STORY_HEIGHT - 250
const MARGIN_X = 84
const CARD_PAD = 56
const MIN_FONT = 30
const MAX_FONT = 44

const HEADING = "Montserrat, Inter, system-ui, sans-serif"
const BODY = "Inter, system-ui, sans-serif"
// Hebrew has no glyphs in Inter or Montserrat, so the phone's own Hebrew font is used for that one line.
const HEBREW = "Inter, 'Noto Sans Hebrew', 'Arial Hebrew', 'Segoe UI', Arial, system-ui, sans-serif"

const NAVY_950 = '#071433'
const NAVY_900 = '#0E2250'
const NAVY_700 = '#1B3A78'
const GOLD_500 = '#D4AF37'
const GOLD_700 = '#8A6D12'
const GOLD_100 = '#FBEFC4'
const GOLD_50 = '#FBF7E8'
const GOLD_LINE = '#E8DDB0'
const ON_NAVY = '#E6ECFA'
const ON_NAVY_SOFT = '#C9D4F0'

const SLOGAN = 'Bringing Every Cell Group Together.'
const HEBREW_TEXT = 'ישוע המלך'

/** Waits for the page fonts, so the picture does not fall back to a plain font. Never blocks for long. */
async function loadFonts() {
  if (typeof document === 'undefined' || !document.fonts?.load) return
  const wanted = [
    `800 40px Montserrat`,
    `700 40px Montserrat`,
    `400 40px Inter`,
    `500 40px Inter`,
    `700 40px Inter`,
  ]
  try {
    await Promise.race([
      Promise.all(wanted.map((font) => document.fonts.load(font, 'Aa'))),
      new Promise((resolve) => setTimeout(resolve, 2500)),
    ])
  } catch {
    // keep going with whatever fonts exist
  }
}

function setSpacing(ctx, px) {
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${px}px`
}

// ---------- text layout ----------

/** Words, runs of spaces and line breaks, each with its character range in the original text. */
function tokenize(text) {
  const tokens = []
  const pattern = /\n|[^\S\n]+|\S+/g
  let match
  while ((match = pattern.exec(text)) !== null) {
    const kind = match[0] === '\n' ? 'newline' : /^\s/.test(match[0]) ? 'space' : 'word'
    tokens.push({ text: match[0], start: match.index, end: match.index + match[0].length, kind })
  }
  return tokens
}

/**
 * Breaks the text into lines no wider than maxWidth with the font already set on ctx. Every item keeps its character
 * range, so highlights can be drawn on exactly the right words.
 */
function layoutText(ctx, text, maxWidth) {
  const lines = []
  let line = { items: [], width: 0 }

  const endLine = () => {
    while (line.items.length > 0 && line.items[line.items.length - 1].kind === 'space') line.items.pop()
    const last = line.items[line.items.length - 1]
    line.width = last ? last.x + last.width : 0
    lines.push(line)
    line = { items: [], width: 0 }
  }

  for (const token of tokenize(text)) {
    if (token.kind === 'newline') {
      endLine()
      continue
    }
    const width = ctx.measureText(token.text).width
    if (token.kind === 'space') {
      if (line.items.length > 0) {
        line.items.push({ ...token, x: line.width, width })
        line.width += width
      }
      continue
    }
    if (line.width + width > maxWidth && line.items.length > 0) endLine()

    if (width <= maxWidth) {
      line.items.push({ ...token, x: line.width, width })
      line.width += width
      continue
    }
    // A single word wider than the line (a long link, say): break it by characters.
    let from = 0
    while (from < token.text.length) {
      let to = from + 1
      while (to < token.text.length && ctx.measureText(token.text.slice(from, to + 1)).width <= maxWidth) to++
      const piece = token.text.slice(from, to)
      if (line.items.length > 0) endLine()
      const pieceWidth = ctx.measureText(piece).width
      line.items.push({
        text: piece, kind: 'word', start: token.start + from, end: token.start + to, x: 0, width: pieceWidth,
      })
      line.width = pieceWidth
      from = to
    }
  }
  if (line.items.length > 0 || lines.length === 0) endLine()
  return lines
}

const BLANK_LINE_FACTOR = 0.55

function linesHeight(lines, lineHeight) {
  return lines.reduce((sum, line) => sum + (line.items.length === 0 ? lineHeight * BLANK_LINE_FACTOR : lineHeight), 0)
}

function setBodyFont(ctx, px, weight = 400) {
  ctx.font = `${weight} ${px}px ${BODY}`
}

/** Wraps a short text into at most maxLines lines (the last one ends in "…" if it was cut). */
function wrapShort(ctx, text, maxWidth, maxLines) {
  const lines = layoutText(ctx, text, maxWidth)
  if (lines.length <= maxLines) return lines.map((line) => lineText(text, line))
  const kept = lines.slice(0, maxLines).map((line) => lineText(text, line))
  kept[maxLines - 1] = `${kept[maxLines - 1].replace(/[\s.,;:!?]+$/, '')}…`
  return kept
}

function lineText(text, line) {
  if (line.items.length === 0) return ''
  return text.slice(line.items[0].start, line.items[line.items.length - 1].end)
}

// ---------- fitting the answer into the space ----------

/** The answer at the biggest font (MAX_FONT down to MIN_FONT) whose card height fits, or null. */
function fitAnswer(ctx, text, innerWidth, otherHeight, availableHeight, minFont = MIN_FONT) {
  for (let px = MAX_FONT; px >= minFont; px -= 2) {
    setBodyFont(ctx, px)
    const lines = layoutText(ctx, text, innerWidth)
    const lineHeight = Math.round(px * 1.5)
    const height = otherHeight + linesHeight(lines, lineHeight) + CARD_PAD * 2
    if (height <= availableHeight) return { px, lines, lineHeight, height }
  }
  return null
}

/** Positions just after a sentence end, and (as a fallback) after any word. */
function cutPoints(text) {
  const sentences = []
  const words = []
  const sentenceEnd = /[.!?…]+["”’')\]]*(?=\s|$)/g
  let match
  while ((match = sentenceEnd.exec(text)) !== null) sentences.push(match.index + match[0].length)
  const wordEnd = /\S+/g
  while ((match = wordEnd.exec(text)) !== null) words.push(match.index + match[0].length)
  return { sentences, words }
}

/** "…" after a cut. After a full stop it gets a space ("today. …") so the two marks do not run together. */
function withEllipsis(text) {
  const trimmed = text.trimEnd()
  return /[.!?]["”’')\]]*$/.test(trimmed) ? `${trimmed} …` : `${trimmed}…`
}

function clipHighlights(highlights, length) {
  return (highlights ?? [])
    .filter((r) => r.start < length)
    .map((r) => ({ start: r.start, end: Math.min(r.end, length) }))
}

/**
 * The longest start of the text (cut after a sentence when possible) that still fits, with "…" at the end.
 * Returns { text, highlights, fit } or null when not even a few words fit.
 */
function truncateToFit(ctx, text, highlights, innerWidth, otherHeight, availableHeight) {
  const { sentences, words } = cutPoints(text)
  const fits = (end) => {
    const candidate = withEllipsis(text.slice(0, end))
    return fitAnswer(ctx, candidate, innerWidth, otherHeight, availableHeight, MIN_FONT) !== null
  }
  const longestThatFits = (points) => {
    let low = 0
    let high = points.length - 1
    let best = -1
    while (low <= high) {
      const mid = (low + high) >> 1
      if (fits(points[mid])) {
        best = mid
        low = mid + 1
      } else {
        high = mid - 1
      }
    }
    return best < 0 ? null : points[best]
  }

  // A cut after a sentence reads best, but only if it keeps a good part of the answer.
  const sentenceCut = longestThatFits(sentences.filter((end) => end < text.trimEnd().length))
  const wordCut = longestThatFits(words)
  let end = sentenceCut
  if (end === null || (wordCut !== null && end < wordCut * 0.5)) end = wordCut
  if (end === null) return null

  const shown = withEllipsis(text.slice(0, end))
  const clipped = clipHighlights(highlights, end)
  return { text: shown, highlights: clipped, fit: fitAnswer(ctx, shown, innerWidth, otherHeight, availableHeight, MIN_FONT) }
}

// ---------- drawing pieces ----------

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
}

function drawBackdrop(ctx) {
  const gradient = ctx.createRadialGradient(540, 1190, 40, 540, 1190, 1350)
  gradient.addColorStop(0, NAVY_700)
  gradient.addColorStop(0.45, NAVY_900)
  gradient.addColorStop(1, NAVY_950)
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, STORY_WIDTH, STORY_HEIGHT)

  // The faint network from the design guide, only at the edges so it never competes with the words.
  const nodes = [
    [40, 330], [120, 520], [60, 760], [150, 980], [50, 1220], [130, 1450], [70, 1700],
    [1040, 400], [960, 600], [1020, 840], [940, 1080], [1030, 1300], [950, 1540], [1010, 1750],
  ]
  ctx.lineWidth = 2
  ctx.strokeStyle = 'rgba(212,175,55,0.28)'
  ctx.beginPath()
  for (const side of [nodes.slice(0, 7), nodes.slice(7)]) {
    side.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)))
  }
  ctx.stroke()
  ctx.fillStyle = 'rgba(212,175,55,0.55)'
  for (const [x, y] of nodes) {
    ctx.beginPath()
    ctx.arc(x, y, 6, 0, Math.PI * 2)
    ctx.fill()
  }
}

function drawLogo(ctx, y) {
  const square = 60
  setSpacing(ctx, 8)
  ctx.font = `800 36px ${HEADING}`
  const textWidth = ctx.measureText('CELLS').width
  const gap = 22
  const total = square + gap + textWidth
  const x = (STORY_WIDTH - total) / 2

  roundRect(ctx, x + 1.5, y + 1.5, square - 3, square - 3, 15)
  ctx.lineWidth = 3
  ctx.strokeStyle = GOLD_500
  ctx.stroke()
  ctx.fillStyle = GOLD_500
  ctx.beginPath()
  ctx.arc(x + square / 2, y + square / 2, 11, 0, Math.PI * 2)
  ctx.fill()

  ctx.fillStyle = '#FFFFFF'
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillText('CELLS', x + square + gap, y + square / 2 + 2)
  setSpacing(ctx, 0)
}

function drawReference(ctx, reference, y) {
  const label = `${reference.toUpperCase()}  ·  NIV`
  let size = 34
  setSpacing(ctx, 6)
  ctx.font = `700 ${size}px ${HEADING}`
  while (ctx.measureText(label).width > STORY_WIDTH - MARGIN_X * 2 && size > 22) {
    size -= 2
    ctx.font = `700 ${size}px ${HEADING}`
  }
  ctx.fillStyle = GOLD_500
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  // letter spacing adds a trailing gap; shift by half of it to stay centred
  ctx.fillText(label, STORY_WIDTH / 2 + 3, y)
  setSpacing(ctx, 0)
}

function drawLines(ctx, lines, x, y, px, lineHeight, highlights) {
  setBodyFont(ctx, px)
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  let top = y
  for (const line of lines) {
    if (line.items.length === 0) {
      top += lineHeight * BLANK_LINE_FACTOR
      continue
    }
    const baseline = top + lineHeight / 2 + px * 0.34
    for (const item of line.items) {
      // Cut the word at every highlight edge so each part is drawn marked or plain.
      const cuts = new Set([0, item.text.length])
      for (const r of highlights) {
        if (r.end > item.start && r.start < item.end) {
          cuts.add(Math.max(0, Math.min(item.text.length, r.start - item.start)))
          cuts.add(Math.max(0, Math.min(item.text.length, r.end - item.start)))
        }
      }
      const edges = [...cuts].sort((a, b) => a - b)
      for (let i = 0; i < edges.length - 1; i++) {
        const from = edges[i]
        const to = edges[i + 1]
        const piece = item.text.slice(from, to)
        const offset = ctx.measureText(item.text.slice(0, from)).width
        const width = ctx.measureText(piece).width
        const marked = highlights.some((r) => r.start <= item.start + from && r.end >= item.start + to)
        const px0 = x + item.x + offset
        if (marked) {
          // The same look as the app: gold-100 bar with a gold underline.
          ctx.fillStyle = GOLD_100
          ctx.fillRect(px0, baseline - px * 0.93, width, px * 1.22)
          ctx.fillStyle = GOLD_500
          ctx.fillRect(px0, baseline + px * 0.16, width, Math.max(3, px * 0.09))
        }
        if (item.kind === 'word') {
          ctx.fillStyle = NAVY_900
          ctx.fillText(piece, px0, baseline)
        }
      }
    }
    top += lineHeight
  }
}

function drawFooter(ctx) {
  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'
  // "ישוע המלך" (Yeshua HaMelech, Jesus is King)
  ctx.direction = 'rtl'
  ctx.font = `700 54px ${HEBREW}`
  ctx.fillStyle = ON_NAVY
  ctx.fillText(HEBREW_TEXT, STORY_WIDTH / 2, SAFE_BOTTOM - 62)
  ctx.direction = 'ltr'

  setSpacing(ctx, 1)
  ctx.font = `700 24px ${HEADING}`
  ctx.fillStyle = GOLD_500
  ctx.fillText(SLOGAN, STORY_WIDTH / 2 + 0.5, SAFE_BOTTOM)
  setSpacing(ctx, 0)
}

function drawQrBlock(ctx, url, top) {
  const qr = 230
  const gap = 38
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  setSpacing(ctx, 4)
  ctx.font = `800 34px ${HEADING}`
  const titleWidth = ctx.measureText('SEE FULL STORY').width
  setSpacing(ctx, 0)
  ctx.font = `500 28px ${BODY}`
  const hintWidth = ctx.measureText('Scan to read all of it.').width
  const textWidth = Math.max(titleWidth, hintWidth)
  const total = qr + gap + textWidth
  const x = (STORY_WIDTH - total) / 2

  // the white tile the code sits on (the code carries its own quiet border)
  ctx.save()
  roundRect(ctx, x, top, qr, qr, 22)
  ctx.clip()
  drawQr(ctx, url, x, top, qr, { dark: NAVY_950, light: '#FFFFFF' })
  ctx.restore()

  const textX = x + qr + gap
  ctx.fillStyle = GOLD_500
  setSpacing(ctx, 4)
  ctx.font = `800 34px ${HEADING}`
  ctx.fillText('SEE FULL STORY', textX, top + qr / 2 - 6)
  setSpacing(ctx, 0)
  ctx.fillStyle = ON_NAVY_SOFT
  ctx.font = `500 28px ${BODY}`
  ctx.fillText('Scan to read all of it.', textX, top + qr / 2 + 40)
}

// ---------- the card ----------

/**
 * Draws the story on `canvas` (it is resized to 1080 x 1920).
 *
 * @param canvas an HTMLCanvasElement or OffscreenCanvas
 * @param story  { reference, takeaway, content, highlights: [{start, end}] }
 * @param options { qrUrl } the public page address for the "See full story" QR code, or null for none
 * @returns { truncated, hasQr } what was drawn
 */
export async function drawStoryCard(canvas, story, { qrUrl = null } = {}) {
  await loadFonts()
  canvas.width = STORY_WIDTH
  canvas.height = STORY_HEIGHT
  const ctx = canvas.getContext('2d')

  const content = (story.content ?? '').trim()
  const takeaway = (story.takeaway ?? '').trim()
  const highlights = story.highlights ?? []

  const cardWidth = STORY_WIDTH - MARGIN_X * 2
  const innerWidth = cardWidth - CARD_PAD * 2
  const cardTopMin = 470
  const footerHeight = 118
  const qrBlock = 230
  const qrGap = 36

  // The key takeaway sits in its own box at the top of the card.
  let takeawayLines = []
  let takeawayBoxHeight = 0
  const takeawayInner = innerWidth - 56
  if (takeaway) {
    ctx.font = `700 36px ${BODY}`
    takeawayLines = wrapShort(ctx, takeaway, takeawayInner, 5)
    takeawayBoxHeight = 28 + 30 + 14 + takeawayLines.length * 50 + 28
  }
  const otherHeight = takeaway ? takeawayBoxHeight + 34 : 0

  const bottomTop = (withQr) => (withQr ? SAFE_BOTTOM - footerHeight - qrGap - qrBlock : SAFE_BOTTOM - footerHeight)
  const available = (withQr) => bottomTop(withQr) - 30 - cardTopMin

  // 1. Does everything fit without a QR code?
  let shownText = content
  let shownHighlights = highlights
  let withQr = false
  let fit = fitAnswer(ctx, content, innerWidth, otherHeight, available(false))
  let truncated = false

  // 2. If not, cut at a sentence; the QR code (when there is a link) points to the rest.
  if (!fit) {
    truncated = true
    withQr = Boolean(qrUrl)
    const cut = truncateToFit(ctx, content, highlights, innerWidth, otherHeight, available(withQr))
    if (cut && cut.fit) {
      shownText = cut.text
      shownHighlights = cut.highlights
      fit = cut.fit
    } else {
      // Not even a few words fit (a huge takeaway): show just the start at the smallest size.
      shownText = withEllipsis(content.slice(0, 80))
      shownHighlights = clipHighlights(highlights, 80)
      setBodyFont(ctx, MIN_FONT)
      const lines = layoutText(ctx, shownText, innerWidth)
      fit = { px: MIN_FONT, lines, lineHeight: Math.round(MIN_FONT * 1.5), height: otherHeight + CARD_PAD * 2 + 200 }
    }
  }

  // ----- paint -----
  drawBackdrop(ctx)
  drawLogo(ctx, SAFE_TOP)
  drawReference(ctx, story.reference ?? '', SAFE_TOP + 60 + 78)

  const bandTop = cardTopMin
  const bandHeight = available(withQr)
  const cardHeight = Math.min(fit.height, bandHeight)
  const cardY = bandTop + (bandHeight - cardHeight) * 0.42
  const cardX = MARGIN_X

  ctx.save()
  ctx.shadowColor = 'rgba(0,0,0,0.45)'
  ctx.shadowBlur = 60
  ctx.shadowOffsetY = 24
  roundRect(ctx, cardX, cardY, cardWidth, cardHeight, 34)
  ctx.fillStyle = GOLD_50
  ctx.fill()
  ctx.restore()
  roundRect(ctx, cardX + 1.5, cardY + 1.5, cardWidth - 3, cardHeight - 3, 33)
  ctx.lineWidth = 3
  ctx.strokeStyle = GOLD_LINE
  ctx.stroke()

  let y = cardY + CARD_PAD
  const textX = cardX + CARD_PAD
  if (takeaway) {
    roundRect(ctx, textX, y, innerWidth, takeawayBoxHeight, 24)
    ctx.fillStyle = '#FFFDF6'
    ctx.fill()
    ctx.lineWidth = 2
    ctx.strokeStyle = GOLD_LINE
    ctx.stroke()

    ctx.textAlign = 'left'
    ctx.textBaseline = 'alphabetic'
    setSpacing(ctx, 3)
    ctx.font = `700 22px ${BODY}`
    ctx.fillStyle = GOLD_700
    ctx.fillText('KEY TAKEAWAY', textX + 28, y + 28 + 22)
    setSpacing(ctx, 0)
    ctx.font = `700 36px ${BODY}`
    ctx.fillStyle = NAVY_900
    takeawayLines.forEach((line, i) => ctx.fillText(line, textX + 28, y + 28 + 30 + 14 + 36 + i * 50 - 6))
    y += takeawayBoxHeight + 34
  }

  drawLines(ctx, fit.lines, textX, y, fit.px, fit.lineHeight, shownHighlights)

  if (withQr) drawQrBlock(ctx, qrUrl, bottomTop(true))
  drawFooter(ctx)

  return { truncated, hasQr: withQr }
}

/** The card as a PNG file's bytes. */
export function canvasToBlob(canvas) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('The picture could not be made.'))), 'image/png')
  })
}

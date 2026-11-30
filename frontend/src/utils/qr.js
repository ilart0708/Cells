// A small QR Code generator for the "See full story" link on a shared story card.
//
// Why it exists: the `qrcode` package could not be installed in the session that built this feature (no package
// downloads), and one short link does not need a library. It writes one symbol: byte mode (UTF-8), error correction
// level M, versions 1 to 10 (up to 213 bytes), which is far more than a story link needs. The algorithm follows the
// QR Code specification (ISO/IEC 18004); the layout, Reed-Solomon coding and mask choice are the standard ones, so any
// phone camera reads the result. If a package such as `qrcode` is added later, only this file needs to be replaced.

// Per version 1..10 at level M: error correction codewords per block, and number of blocks.
const EC_CODEWORDS_PER_BLOCK = [10, 16, 26, 18, 24, 16, 18, 22, 22, 26]
const NUM_BLOCKS = [1, 1, 1, 2, 2, 4, 4, 4, 5, 5]
const MAX_VERSION = 10
const FORMAT_BITS_M = 0 // the two format bits that mean level M

/** All the bytes that carry data or error correction in a symbol of this version (the standard formula). */
function rawDataModules(version) {
  let result = (16 * version + 128) * version + 64
  if (version >= 2) {
    const numAlign = Math.floor(version / 7) + 2
    result -= (25 * numAlign - 10) * numAlign - 55
    if (version >= 7) result -= 36
  }
  return result
}

function dataCodewords(version) {
  const raw = Math.floor(rawDataModules(version) / 8)
  return raw - EC_CODEWORDS_PER_BLOCK[version - 1] * NUM_BLOCKS[version - 1]
}

// ---------- Reed-Solomon over GF(256), polynomial 0x11D ----------
function gfMultiply(x, y) {
  let z = 0
  for (let i = 7; i >= 0; i--) {
    z = (z << 1) ^ ((z >>> 7) * 0x11d)
    z ^= ((y >>> i) & 1) * x
  }
  return z
}

function rsDivisor(degree) {
  const result = new Array(degree).fill(0)
  result[degree - 1] = 1
  let root = 1
  for (let i = 0; i < degree; i++) {
    for (let j = 0; j < degree; j++) {
      result[j] = gfMultiply(result[j], root)
      if (j + 1 < degree) result[j] ^= result[j + 1]
    }
    root = gfMultiply(root, 2)
  }
  return result
}

function rsRemainder(data, divisor) {
  const result = new Array(divisor.length).fill(0)
  for (const byte of data) {
    const factor = byte ^ result.shift()
    result.push(0)
    divisor.forEach((coef, i) => {
      result[i] ^= gfMultiply(coef, factor)
    })
  }
  return result
}

// ---------- the data bits ----------
function utf8(text) {
  return Array.from(new TextEncoder().encode(text))
}

function appendBits(bits, value, count) {
  for (let i = count - 1; i >= 0; i--) bits.push((value >>> i) & 1)
}

function buildDataCodewords(bytes, version) {
  const capacityBits = dataCodewords(version) * 8
  const bits = []
  appendBits(bits, 0b0100, 4) // byte mode
  appendBits(bits, bytes.length, version <= 9 ? 8 : 16)
  for (const b of bytes) appendBits(bits, b, 8)
  appendBits(bits, 0, Math.min(4, capacityBits - bits.length)) // terminator
  appendBits(bits, 0, (8 - (bits.length % 8)) % 8)
  const codewords = []
  for (let i = 0; i < bits.length; i += 8) {
    codewords.push(bits.slice(i, i + 8).reduce((acc, bit) => (acc << 1) | bit, 0))
  }
  for (let pad = 0xec; codewords.length < dataCodewords(version); pad ^= 0xec ^ 0x11) codewords.push(pad)
  return codewords
}

/** Splits into blocks, adds error correction to each and interleaves them, as the standard requires. */
function addEccAndInterleave(data, version) {
  const numBlocks = NUM_BLOCKS[version - 1]
  const eccLen = EC_CODEWORDS_PER_BLOCK[version - 1]
  const rawCodewords = Math.floor(rawDataModules(version) / 8)
  const numShortBlocks = numBlocks - (rawCodewords % numBlocks)
  const shortBlockLen = Math.floor(rawCodewords / numBlocks)

  const blocks = []
  const divisor = rsDivisor(eccLen)
  for (let i = 0, k = 0; i < numBlocks; i++) {
    const dat = data.slice(k, k + shortBlockLen - eccLen + (i < numShortBlocks ? 0 : 1))
    k += dat.length
    const ecc = rsRemainder(dat, divisor)
    if (i < numShortBlocks) dat.push(0)
    blocks.push(dat.concat(ecc))
  }

  const result = []
  for (let i = 0; i < blocks[0].length; i++) {
    blocks.forEach((block, j) => {
      if (i !== shortBlockLen - eccLen || j >= numShortBlocks) result.push(block[i])
    })
  }
  return result
}

// ---------- the symbol ----------
function bit(value, index) {
  return ((value >>> index) & 1) !== 0
}

function alignmentPositions(version) {
  if (version === 1) return []
  const numAlign = Math.floor(version / 7) + 2
  const size = version * 4 + 17
  const step = Math.ceil((version * 4 + 4) / (numAlign * 2 - 2)) * 2
  const result = [6]
  for (let pos = size - 7; result.length < numAlign; pos -= step) result.splice(1, 0, pos)
  return result
}

function maskApplies(mask, x, y) {
  switch (mask) {
    case 0: return (x + y) % 2 === 0
    case 1: return y % 2 === 0
    case 2: return x % 3 === 0
    case 3: return (x + y) % 3 === 0
    case 4: return (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0
    case 5: return ((x * y) % 2) + ((x * y) % 3) === 0
    case 6: return ((((x * y) % 2) + ((x * y) % 3)) % 2) === 0
    default: return ((((x + y) % 2) + ((x * y) % 3)) % 2) === 0
  }
}

class QrSymbol {
  constructor(version, codewords) {
    this.version = version
    this.size = version * 4 + 17
    this.modules = Array.from({ length: this.size }, () => new Array(this.size).fill(false))
    this.isFunction = Array.from({ length: this.size }, () => new Array(this.size).fill(false))

    this.drawFunctionPatterns()
    this.drawCodewords(addEccAndInterleave(codewords, version))

    // The standard picks the mask with the lowest penalty (it keeps the pattern easy to scan).
    let bestMask = 0
    let bestPenalty = Infinity
    for (let mask = 0; mask < 8; mask++) {
      this.applyMask(mask)
      this.drawFormatBits(mask)
      const penalty = this.penalty()
      if (penalty < bestPenalty) {
        bestMask = mask
        bestPenalty = penalty
      }
      this.applyMask(mask) // masking twice undoes it
    }
    this.applyMask(bestMask)
    this.drawFormatBits(bestMask)
  }

  setFunction(x, y, dark) {
    this.modules[y][x] = dark
    this.isFunction[y][x] = true
  }

  drawFunctionPatterns() {
    const size = this.size
    for (let i = 0; i < size; i++) {
      this.setFunction(6, i, i % 2 === 0)
      this.setFunction(i, 6, i % 2 === 0)
    }
    this.drawFinder(3, 3)
    this.drawFinder(size - 4, 3)
    this.drawFinder(3, size - 4)

    const positions = alignmentPositions(this.version)
    const count = positions.length
    for (let i = 0; i < count; i++) {
      for (let j = 0; j < count; j++) {
        const onFinder = (i === 0 && j === 0) || (i === 0 && j === count - 1) || (i === count - 1 && j === 0)
        if (!onFinder) this.drawAlignment(positions[i], positions[j])
      }
    }
    this.drawFormatBits(0) // placeholder, so the area counts as function modules
    this.drawVersion()
  }

  drawFinder(cx, cy) {
    for (let dy = -4; dy <= 4; dy++) {
      for (let dx = -4; dx <= 4; dx++) {
        const dist = Math.max(Math.abs(dx), Math.abs(dy))
        const x = cx + dx
        const y = cy + dy
        if (x >= 0 && x < this.size && y >= 0 && y < this.size) this.setFunction(x, y, dist !== 2 && dist !== 4)
      }
    }
  }

  drawAlignment(cx, cy) {
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) this.setFunction(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1)
    }
  }

  drawFormatBits(mask) {
    const data = (FORMAT_BITS_M << 3) | mask
    let rem = data
    for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537)
    const bits = ((data << 10) | rem) ^ 0x5412

    for (let i = 0; i <= 5; i++) this.setFunction(8, i, bit(bits, i))
    this.setFunction(8, 7, bit(bits, 6))
    this.setFunction(8, 8, bit(bits, 7))
    this.setFunction(7, 8, bit(bits, 8))
    for (let i = 9; i < 15; i++) this.setFunction(14 - i, 8, bit(bits, i))

    const size = this.size
    for (let i = 0; i < 8; i++) this.setFunction(size - 1 - i, 8, bit(bits, i))
    for (let i = 8; i < 15; i++) this.setFunction(8, size - 15 + i, bit(bits, i))
    this.setFunction(8, size - 8, true) // the always-dark module
  }

  drawVersion() {
    if (this.version < 7) return
    let rem = this.version
    for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25)
    const bits = (this.version << 12) | rem
    for (let i = 0; i < 18; i++) {
      const dark = bit(bits, i)
      const a = this.size - 11 + (i % 3)
      const b = Math.floor(i / 3)
      this.setFunction(a, b, dark)
      this.setFunction(b, a, dark)
    }
  }

  drawCodewords(data) {
    const size = this.size
    let i = 0
    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5
      for (let vert = 0; vert < size; vert++) {
        for (let j = 0; j < 2; j++) {
          const x = right - j
          const upward = ((right + 1) & 2) === 0
          const y = upward ? size - 1 - vert : vert
          if (!this.isFunction[y][x] && i < data.length * 8) {
            this.modules[y][x] = bit(data[i >>> 3], 7 - (i & 7))
            i++
          }
        }
      }
    }
  }

  applyMask(mask) {
    for (let y = 0; y < this.size; y++) {
      for (let x = 0; x < this.size; x++) {
        if (!this.isFunction[y][x] && maskApplies(mask, x, y)) this.modules[y][x] = !this.modules[y][x]
      }
    }
  }

  /** The four penalty rules of the standard, in their plain form. */
  penalty() {
    const size = this.size
    const m = this.modules
    let total = 0

    // 1. Runs of five or more equal modules in a row or column, and
    // 3. patterns that look like a finder (1011101) with four light modules beside it.
    const finderLike = [1, 0, 1, 1, 1, 0, 1]
    for (const horizontal of [true, false]) {
      for (let a = 0; a < size; a++) {
        let runColor = null
        let runLength = 0
        const line = []
        for (let b = 0; b < size; b++) {
          const dark = horizontal ? m[a][b] : m[b][a]
          line.push(dark ? 1 : 0)
          if (dark === runColor) {
            runLength++
            if (runLength === 5) total += 3
            else if (runLength > 5) total += 1
          } else {
            runColor = dark
            runLength = 1
          }
        }
        for (let b = 0; b + 7 <= size; b++) {
          if (!finderLike.every((v, k) => line[b + k] === v)) continue
          const before = b >= 4 && line.slice(b - 4, b).every((v) => v === 0)
          const after = b + 11 <= size && line.slice(b + 7, b + 11).every((v) => v === 0)
          if (before || after) total += 40
        }
      }
    }

    // 2. Blocks of 2 x 2 equal modules.
    for (let y = 0; y < size - 1; y++) {
      for (let x = 0; x < size - 1; x++) {
        const c = m[y][x]
        if (c === m[y][x + 1] && c === m[y + 1][x] && c === m[y + 1][x + 1]) total += 3
      }
    }

    // 4. How far the share of dark modules is from half.
    let dark = 0
    for (const row of m) for (const cell of row) if (cell) dark++
    const percent = (dark * 100) / (size * size)
    total += Math.floor(Math.abs(percent - 50) / 5) * 10
    return total
  }
}

/**
 * The QR symbol for a text, as { size, get(x, y) } (true = dark module).
 * Throws if the text needs more than version 10 (213 bytes).
 */
export function qrSymbol(text) {
  const bytes = utf8(text)
  for (let version = 1; version <= MAX_VERSION; version++) {
    const lengthBits = version <= 9 ? 8 : 16
    if (4 + lengthBits + bytes.length * 8 <= dataCodewords(version) * 8) {
      const symbol = new QrSymbol(version, buildDataCodewords(bytes, version))
      return { size: symbol.size, version, get: (x, y) => symbol.modules[y][x] }
    }
  }
  throw new Error('That text is too long for the QR code.')
}

/**
 * Draws the QR code on a canvas context with its top-left corner at (x, y), `px` pixels wide and tall, including a
 * quiet zone of four modules (the standard's blank border) in the light colour.
 */
export function drawQr(ctx, text, x, y, px, { dark = '#071433', light = '#ffffff' } = {}) {
  const { size, get } = qrSymbol(text)
  const quiet = 4
  const total = size + quiet * 2
  const cell = px / total
  ctx.fillStyle = light
  ctx.fillRect(x, y, px, px)
  ctx.fillStyle = dark
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      if (!get(col, row)) continue
      // A hair of overlap stops light seams between neighbouring squares at fractional sizes.
      ctx.fillRect(x + (col + quiet) * cell, y + (row + quiet) * cell, cell + 0.5, cell + 0.5)
    }
  }
}

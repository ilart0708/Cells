import { isNative } from '../platform'
import { canvasToBlob } from './storyCard'

const FILE_NAME = 'cells-story.png'

/** Downloads the picture (the website). */
function saveBlob(blob) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = FILE_NAME
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

/**
 * In the app: write the picture to the phone's cache and open the system share sheet (Instagram, Facebook, Messages,
 * Save to Photos and so on). The two plugins are loaded only here, so the website never needs them.
 */
async function shareOnPhone(canvas) {
  const [filesystem, share] = await Promise.all([import('@capacitor/filesystem'), import('@capacitor/share')])
  const data = canvas.toDataURL('image/png').split(',')[1]
  const written = await filesystem.Filesystem.writeFile({
    path: `cells-story-${Date.now()}.png`,
    data,
    directory: filesystem.Directory.Cache,
  })
  try {
    await share.Share.share({ title: 'CELLS', dialogTitle: 'Share your story', files: [written.uri] })
    return 'shared'
  } catch (e) {
    if (/cancel/i.test(e?.message ?? '')) return 'cancelled'
    throw e
  }
}

/**
 * Hands the picture to the person's share sheet. Returns 'shared', 'cancelled' (they closed the sheet) or 'saved'
 * (this browser cannot share files, so the picture was downloaded instead).
 */
export async function shareStoryImage(canvas) {
  if (isNative) return shareOnPhone(canvas)

  const blob = await canvasToBlob(canvas)
  const file = new File([blob], FILE_NAME, { type: 'image/png' })
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'CELLS' })
      return 'shared'
    } catch (e) {
      if (e?.name === 'AbortError') return 'cancelled'
      // any other failure: fall through and download the picture instead
    }
  }
  saveBlob(blob)
  return 'saved'
}

/** Always downloads the picture (a button for the website). */
export async function saveStoryImage(canvas) {
  saveBlob(await canvasToBlob(canvas))
}

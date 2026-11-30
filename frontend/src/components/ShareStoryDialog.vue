<script setup>
import { computed, nextTick, ref, watch } from 'vue'
import { storyUrl } from '../api/sharing'
import { saveStoryImage, shareStoryImage } from '../utils/shareImage'
import { drawStoryCard } from '../utils/storyCard'
import BaseDialog from './BaseDialog.vue'
import { btnOutline, btnPrimary } from './buttonClasses'

// Shows the story picture for one answer and hands it to the share sheet. Nothing is uploaded: the picture is
// drawn on this device. The picture never holds a name, room or church.
const props = defineProps({
  // { reference, takeaway, content, highlights }
  story: { type: Object, required: true },
  // The answer's public share token, or null when the author has not allowed sharing.
  shareToken: { type: String, default: null },
})

const open = defineModel('open', { type: Boolean, default: false })
const canvas = ref(null)
const state = ref('drawing') // drawing | ready | error
const drawn = ref({ truncated: false, hasQr: false })
const busy = ref(false)
const note = ref('')

const qrUrl = computed(() => (props.shareToken ? storyUrl(props.shareToken) : null))

async function draw() {
  state.value = 'drawing'
  note.value = ''
  await nextTick()
  if (!canvas.value) return
  try {
    drawn.value = await drawStoryCard(canvas.value, props.story, { qrUrl: qrUrl.value })
    state.value = 'ready'
  } catch {
    state.value = 'error'
  }
}

watch(open, (value) => value && draw(), { flush: 'post' })

async function share() {
  if (busy.value || state.value !== 'ready') return
  busy.value = true
  note.value = ''
  try {
    const result = await shareStoryImage(canvas.value)
    if (result === 'saved') note.value = 'Your picture was downloaded. Look in your Downloads folder to post it.'
  } catch {
    note.value = 'The picture could not be shared. Please try Download.'
  } finally {
    busy.value = false
  }
}

async function save() {
  if (busy.value || state.value !== 'ready') return
  busy.value = true
  note.value = ''
  try {
    const result = await saveStoryImage(canvas.value)
    if (result === 'downloaded') note.value = 'Your picture was downloaded. Look in your Downloads folder.'
    else if (result === 'shared') note.value = 'Choose “Save image” or Photos in the list to keep it on your phone.'
  } catch {
    note.value = 'The picture could not be downloaded.'
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <BaseDialog v-model:open="open" title="Share as a story">
    <div class="space-y-4">
      <p class="text-sm text-muted">
        A picture sized for Instagram and Facebook Stories. Your name, room and church are not on it.
      </p>

      <div class="mx-auto w-full max-w-[220px] overflow-hidden rounded-[18px] border border-line bg-navy-900">
        <canvas
          ref="canvas"
          class="block h-auto w-full"
          role="img"
          :aria-label="`Story picture for ${story.reference}`"
        ></canvas>
      </div>

      <p v-if="state === 'drawing'" role="status" class="text-center text-sm text-muted">Making your picture…</p>
      <p v-else-if="state === 'error'" role="alert" class="text-center text-sm font-semibold text-red-700">
        The picture could not be made. Please close this and try again.
      </p>
      <p
        v-else-if="drawn.truncated && !drawn.hasQr"
        class="rounded-xl bg-gold-50 px-4 py-3 text-sm text-navy-900"
      >
        This answer is long, so the picture shows the start of it. The author has not allowed a link to the full story.
      </p>
      <p v-else-if="drawn.hasQr" class="rounded-xl bg-gold-50 px-4 py-3 text-sm text-navy-900">
        The full answer is too long for a story, so the picture has a QR code that opens it.
      </p>

      <p v-if="note" role="status" class="text-sm font-semibold text-navy-900">{{ note }}</p>

      <div class="flex flex-wrap justify-end gap-3">
        <button type="button" :class="btnOutline" @click="open = false">Close</button>
        <button type="button" :class="btnOutline" :disabled="busy || state !== 'ready'" @click="save">Download</button>
        <button type="button" :class="btnPrimary" :disabled="busy || state !== 'ready'" @click="share">Share</button>
      </div>
    </div>
  </BaseDialog>
</template>

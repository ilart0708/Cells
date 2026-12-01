<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { editSubmission } from '../api/participation'
import { ApiError } from '../api/http'
import { shiftForTrim } from '../utils/highlights'
import { btnOutline } from './buttonClasses'
import SubmissionForm from './SubmissionForm.vue'

// "Fix a mistake": for a few minutes after sharing, the author can change their own answer. The server decides how
// long is left (editSecondsLeft on my answer); this panel only counts it down so the button can disappear in time.
const props = defineProps({
  roomId: { type: Number, required: true },
  // my answer: { id, content, takeaway, highlights, editSecondsLeft }
  submission: { type: Object, required: true },
})

const emit = defineEmits(['changed'])

const secondsLeft = ref(props.submission.editSecondsLeft ?? 0)
const editing = ref(false)
const draft = ref('')
const draftTakeaway = ref('')
const draftHighlights = ref([])
const saving = ref(false)
const error = ref('')
const notice = ref('')
let timer = null

function startTimer() {
  clearInterval(timer)
  if (secondsLeft.value <= 0) return
  timer = setInterval(() => {
    secondsLeft.value = Math.max(0, secondsLeft.value - 1)
    if (secondsLeft.value === 0) {
      clearInterval(timer)
      if (editing.value) error.value = 'The time to fix a mistake is over. If you save now, it may be refused.'
    }
  }, 1000)
}

// A fresh answer from the server resets the clock.
watch(
  () => props.submission.editSecondsLeft,
  (value) => {
    secondsLeft.value = value ?? 0
    startTimer()
  },
  { immediate: true },
)
onBeforeUnmount(() => clearInterval(timer))

const clock = computed(() => {
  const m = Math.floor(secondsLeft.value / 60)
  const s = String(secondsLeft.value % 60).padStart(2, '0')
  return `${m}:${s}`
})

function open() {
  draft.value = props.submission.content
  draftTakeaway.value = props.submission.takeaway ?? ''
  draftHighlights.value = (props.submission.highlights ?? []).map((h) => ({ start: h.start, end: h.end }))
  error.value = ''
  notice.value = ''
  editing.value = true
}

async function save() {
  if (saving.value) return
  error.value = ''
  const text = draft.value.trim()
  if (!text) {
    error.value = 'Please write your understanding of the passage.'
    return
  }
  saving.value = true
  try {
    await editSubmission(
      props.roomId,
      props.submission.id,
      text,
      draftTakeaway.value.trim(),
      shiftForTrim(draft.value, draftHighlights.value),
    )
    editing.value = false
    notice.value = 'Your changes were saved.'
    emit('changed')
  } catch (e) {
    error.value = e instanceof ApiError ? e.fieldErrors?.content || e.message : 'Something went wrong. Please try again.'
    if (e instanceof ApiError && [404, 422].includes(e.status)) emit('changed') // show what is true now
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <div class="space-y-2 border-t border-gold-line pt-3">
    <SubmissionForm
      v-if="editing"
      v-model="draft"
      v-model:takeaway="draftTakeaway"
      v-model:highlights="draftHighlights"
      editing
      :error="error"
      :saving="saving"
      @submit="save"
      @cancel="editing = false"
    />
    <div v-else-if="secondsLeft > 0" class="flex flex-wrap items-center gap-3 px-2">
      <button type="button" :class="btnOutline" @click="open">Fix a mistake</button>
      <span class="text-sm text-muted">
        <span aria-hidden="true">{{ clock }} left</span>
        <span class="sr-only">You can fix a mistake for another {{ Math.ceil(secondsLeft / 60) }} minutes.</span>
      </span>
    </div>
    <p v-if="notice && !editing" role="status" class="px-2 text-sm font-semibold text-navy-900">{{ notice }}</p>
    <p v-if="error && !editing" role="alert" class="px-2 text-sm font-semibold text-red-700">{{ error }}</p>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { ApiError } from '../api/http'
import { clearPassageReaction, getPassageReactions, reactToPassage } from '../api/reactions'
import { REACTIONS } from '../constants/reactions'
import { MAX_PASSAGE_LENGTH, snapToWords } from '../utils/highlights'

// Wraps an answer. Select some words in it and a wheel with the four reactions appears: one tap reacts to just that
// passage. Counts are shown, never names. On a phone the wheel is a bar at the bottom of the screen, because the
// phone's own Copy menu sits right above a selection; on a computer it floats next to the selection.
const props = defineProps({
  role: { type: String, default: 'member' }, // 'member' | 'leader'
  roomId: { type: Number, required: true },
  submissionId: { type: Number, required: true },
  content: { type: String, required: true },
  // [{ start, end, counts, mine }] from the answers list, or null to load them here (my own answer).
  passages: { type: Array, default: null },
  // My own answer, or one that was removed: the counts are shown but nothing can be selected.
  readonly: { type: Boolean, default: false },
  // Changes when the room's answers may have changed: reload my own answer's passages.
  refreshKey: { type: [String, Number], default: '' },
})

const MAX_PER_ANSWER = 3
const root = ref(null)
const current = ref(props.passages ?? [])
const loadFailed = ref(false)
const pending = ref(null) // { start, end } of the selection the wheel is for
const visible = ref(false)
const position = ref({ top: 0, left: 0 })
const compact = ref(true)
const busy = ref(false)
const message = ref('')
const notice = ref('')
let holding = false
let hideTimer = null
let readTimer = null

watch(() => props.passages, (value) => {
  if (value) current.value = value
})

async function load() {
  try {
    current.value = await getPassageReactions(props.roomId, props.submissionId)
    loadFailed.value = false
  } catch (e) {
    loadFailed.value = !(e instanceof ApiError && e.status === 404) // an answer that is gone just shows nothing
  }
}
onMounted(() => {
  if (props.passages === null) load()
})
watch(() => props.refreshKey, () => props.passages === null && load())

const mineCount = computed(() => current.value.filter((p) => p.mine).length)
const snippet = (p) => {
  const text = props.content.slice(p.start, p.end)
  return text.length > 120 ? `${text.slice(0, 117)}…` : text
}
const countOf = (p, type) => p.counts?.[type] ?? 0
const pendingText = computed(() => {
  if (!pending.value) return ''
  const text = props.content.slice(pending.value.start, pending.value.end)
  return text.length > 40 ? `${text.slice(0, 37)}…` : text
})
const tooLong = computed(() => pending.value && pending.value.end - pending.value.start > MAX_PASSAGE_LENGTH)

// ---------- selection ----------
const bodyEl = () => root.value?.querySelector('[data-answer-body]') ?? null

function hide() {
  visible.value = false
  pending.value = null
  message.value = ''
}

function scheduleHide() {
  clearTimeout(hideTimer)
  hideTimer = setTimeout(() => {
    if (!holding && !busy.value) hide()
  }, 250)
}

function place(range) {
  compact.value = window.matchMedia('(max-width: 639px)').matches
  if (compact.value) return
  const rect = range.getBoundingClientRect()
  const width = 400
  position.value = {
    top: Math.max(8, rect.top - 72),
    left: Math.min(Math.max(8, rect.left + rect.width / 2 - width / 2), window.innerWidth - width - 8),
  }
}

function onSelectionChange() {
  clearTimeout(readTimer)
  readTimer = setTimeout(readSelection, 120)
}

function readSelection() {
  const body = bodyEl()
  const selection = window.getSelection()
  if (!body || !selection || selection.rangeCount === 0 || selection.isCollapsed) return scheduleHide()
  const range = selection.getRangeAt(0)
  if (!body.contains(range.startContainer) || !body.contains(range.endContainer)) return scheduleHide()
  // Only trust the positions when the shown text is exactly the answer text.
  if (body.textContent !== props.content) return scheduleHide()

  const before = document.createRange()
  before.selectNodeContents(body)
  before.setEnd(range.startContainer, range.startOffset)
  const start = before.toString().length
  before.setEnd(range.endContainer, range.endOffset)
  const end = before.toString().length

  const snapped = snapToWords(props.content, start, end)
  if (!snapped) return scheduleHide()
  clearTimeout(hideTimer)
  pending.value = snapped
  message.value = ''
  notice.value = ''
  place(range)
  visible.value = true
}

function onScroll() {
  if (!visible.value || compact.value) return
  const selection = window.getSelection()
  if (selection && selection.rangeCount > 0 && !selection.isCollapsed) place(selection.getRangeAt(0))
}

onMounted(() => {
  if (props.readonly) return
  document.addEventListener('selectionchange', onSelectionChange)
  window.addEventListener('scroll', onScroll, { passive: true })
})
onBeforeUnmount(() => {
  document.removeEventListener('selectionchange', onSelectionChange)
  window.removeEventListener('scroll', onScroll)
  clearTimeout(hideTimer)
  clearTimeout(readTimer)
})

// ---------- reacting ----------
async function choose(type) {
  if (busy.value || !pending.value || tooLong.value) return
  busy.value = true
  message.value = ''
  try {
    current.value = await reactToPassage(props.role, props.roomId, props.submissionId, pending.value.start, pending.value.end, type)
    window.getSelection()?.removeAllRanges()
    hide()
    notice.value = 'Your reaction was saved.'
  } catch (e) {
    message.value = e instanceof ApiError ? e.message : 'The reaction could not be saved. Please try again.'
  } finally {
    busy.value = false
    holding = false
  }
}

async function takeBack(passage) {
  if (busy.value) return
  busy.value = true
  notice.value = ''
  try {
    current.value = await clearPassageReaction(props.role, props.roomId, props.submissionId, passage.start, passage.end)
  } catch (e) {
    notice.value = e instanceof ApiError ? e.message : 'The reaction could not be taken back. Please try again.'
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div ref="root" class="space-y-2">
    <slot />

    <p v-if="!readonly && current.length === 0 && !notice" class="text-sm text-muted">
      Select some words to react to just that part.
    </p>
    <p v-if="notice" role="status" class="text-sm font-semibold text-navy-900">{{ notice }}</p>
    <p v-if="loadFailed" role="alert" class="text-sm text-muted">Reactions to parts of this answer could not be loaded.</p>

    <section v-if="current.length > 0" class="space-y-2" aria-label="Parts of this answer that members reacted to">
      <h3 class="text-xs font-bold uppercase tracking-[1px] text-muted">Members reacted to</h3>
      <ul class="space-y-2">
        <li v-for="p in current" :key="`${p.start}-${p.end}`" class="rounded-[14px] border border-gold-line bg-gold-50 p-3">
          <p class="break-words text-sm italic text-navy-900">“{{ snippet(p) }}”</p>
          <ul class="mt-2 flex flex-wrap items-center gap-2">
            <template v-for="r in REACTIONS" :key="r.type">
              <li
                v-if="countOf(p, r.type) > 0"
                :class="[
                  'inline-flex min-h-8 items-center gap-1.5 rounded-full border px-3 text-sm font-semibold text-navy-900',
                  p.mine === r.type ? 'border-gold-500 bg-gold-100' : 'border-line bg-white',
                ]"
              >
                <span aria-hidden="true">{{ r.icon }}</span>{{ r.label }} · {{ countOf(p, r.type) }}
              </li>
            </template>
            <li v-if="p.mine && !readonly">
              <button
                type="button"
                :disabled="busy"
                class="inline-flex min-h-11 items-center rounded-xl px-3 text-sm font-semibold text-muted underline underline-offset-4 hover:text-navy-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-900 disabled:opacity-60"
                @click="takeBack(p)"
              >
                Take back my reaction<span class="sr-only"> to “{{ snippet(p) }}”</span>
              </button>
            </li>
          </ul>
        </li>
      </ul>
      <p v-if="!readonly && mineCount >= MAX_PER_ANSWER" class="text-sm text-muted">
        You have reacted to {{ MAX_PER_ANSWER }} parts of this answer. Take one back to react to another.
      </p>
    </section>

    <Teleport to="body">
      <div
        v-if="visible && pending"
        role="group"
        aria-label="React to the selected words"
        :class="[
          'fixed z-50 border border-line bg-white p-3 shadow-[0_40px_90px_rgba(0,0,0,.55)]',
          compact
            ? 'inset-x-0 bottom-0 rounded-t-[18px] pb-[max(0.75rem,env(safe-area-inset-bottom))]'
            : 'w-[400px] rounded-[18px]',
        ]"
        :style="compact ? undefined : { top: `${position.top}px`, left: `${position.left}px` }"
        @pointerdown="holding = true"
        @pointerup="holding = false"
        @pointercancel="holding = false"
      >
        <div class="mb-2 flex items-start gap-2">
          <p class="min-w-0 flex-1 break-words text-sm text-muted">React to “{{ pendingText }}”</p>
          <button
            type="button"
            class="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl text-navy-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-900"
            aria-label="Close"
            @click="hide"
          >
            <span aria-hidden="true">✕</span>
          </button>
        </div>
        <p v-if="tooLong" role="alert" class="text-sm font-semibold text-red-700">
          Please select a shorter part (up to {{ MAX_PASSAGE_LENGTH }} characters).
        </p>
        <div v-else class="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <button
            v-for="r in REACTIONS"
            :key="r.type"
            type="button"
            :disabled="busy"
            class="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full border border-line bg-white px-3 text-sm font-semibold text-navy-900 hover:bg-app-bg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-900 disabled:opacity-60"
            @click="choose(r.type)"
          >
            <span aria-hidden="true">{{ r.icon }}</span>{{ r.label }}
          </button>
        </div>
        <p v-if="message" role="alert" class="mt-2 text-sm font-semibold text-red-700">{{ message }}</p>
      </div>
    </Teleport>
  </div>
</template>

<script setup>
import { onMounted, ref, watch } from 'vue'
import { getMostReacted } from '../api/reactions'
import { REACTIONS } from '../constants/reactions'
import { btnOutline } from './buttonClasses'

// For the leader writing the group summary: the parts of the answers that members reacted to most.
const props = defineProps({
  roomId: { type: Number, required: true },
  devotionId: { type: Number, required: true },
  canAdd: { type: Boolean, default: false }, // false while the summary can't be edited
  // Changes when the answers may have changed: reload quietly.
  refreshKey: { type: [String, Number], default: '' },
})

const emit = defineEmits(['use'])

const items = ref([])
const failed = ref(false)
const added = ref('') // text of the passage just added, for a short confirmation
let latest = 0

async function load() {
  const id = ++latest
  try {
    const result = await getMostReacted(props.roomId, props.devotionId)
    if (id !== latest) return
    items.value = result
    failed.value = false
  } catch {
    if (id !== latest) return
    failed.value = true
  }
}

function use(item) {
  emit('use', item.text)
  added.value = item.text
}

const countOf = (item, type) => item.counts?.[type] ?? 0

onMounted(load)
watch(() => [props.roomId, props.devotionId, props.refreshKey], load)
</script>

<template>
  <section v-if="items.length > 0 || failed" class="space-y-3 rounded-[18px] border border-line bg-white p-5" aria-labelledby="most-reacted-title">
    <div>
      <h3 id="most-reacted-title" class="text-base font-bold text-navy-900">These parts got the most reactions</h3>
      <p class="mt-1 text-sm text-muted">
        Members selected these parts of the answers and reacted. They can help you see what stood out to the group.
      </p>
    </div>

    <p v-if="failed" role="alert" class="text-sm text-muted">The most-reacted parts could not be loaded.</p>

    <ol v-else class="space-y-3">
      <li v-for="item in items" :key="`${item.submissionId}-${item.text}`" class="space-y-2 rounded-[14px] border border-gold-line bg-gold-50 p-3">
        <p class="break-words text-sm italic text-navy-900">“{{ item.text }}”</p>
        <p class="text-sm text-muted">From {{ item.authorName }}’s answer</p>
        <ul class="flex flex-wrap items-center gap-2">
          <template v-for="r in REACTIONS" :key="r.type">
            <li
              v-if="countOf(item, r.type) > 0"
              class="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-line bg-white px-3 text-sm font-semibold text-navy-900"
            >
              <span aria-hidden="true">{{ r.icon }}</span>{{ r.label }} · {{ countOf(item, r.type) }}
            </li>
          </template>
          <li v-if="canAdd">
            <button type="button" :class="btnOutline" @click="use(item)">
              Add to summary<span class="sr-only"> : “{{ item.text }}”</span>
            </button>
          </li>
        </ul>
      </li>
    </ol>
    <p v-if="added" role="status" class="text-sm font-semibold text-navy-900">Added to your group summary. Don’t forget to save it.</p>
  </section>
</template>

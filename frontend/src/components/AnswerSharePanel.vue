<script setup>
import { ref } from 'vue'
import { ApiError } from '../api/http'
import { setSharing } from '../api/sharing'
import { btnOutline } from './buttonClasses'
import ShareStoryDialog from './ShareStoryDialog.vue'
import ToggleSwitch from './ToggleSwitch.vue'

// For the author's own answer: the "Allow sharing outside CELLS" switch and the story button.
const props = defineProps({
  roomId: { type: Number, required: true },
  submissionId: { type: Number, required: true },
  allowSharing: { type: Boolean, default: false },
  shareToken: { type: String, default: null },
  story: { type: Object, required: true },
})

const emit = defineEmits(['changed'])

const busy = ref(false)
const error = ref('')
const dialogOpen = ref(false)

async function toggle() {
  if (busy.value) return
  busy.value = true
  error.value = ''
  try {
    await setSharing(props.roomId, props.submissionId, !props.allowSharing)
    emit('changed')
  } catch (e) {
    error.value = e instanceof ApiError && e.status === 0 ? e.message : 'This could not be changed. Please try again.'
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="space-y-2 border-t border-gold-line pt-3">
    <ToggleSwitch :checked="allowSharing" label="Allow sharing outside CELLS" :disabled="busy" @toggle="toggle" />
    <p class="px-2 text-sm text-muted">
      {{
        allowSharing
          ? 'Members of your room can share this answer as an anonymous story. Turning this off stops the link at once.'
          : 'Off. Only your room can read this answer.'
      }}
    </p>
    <p v-if="error" role="alert" class="px-2 text-sm font-semibold text-red-700">{{ error }}</p>
    <div class="px-2">
      <button type="button" :class="btnOutline" @click="dialogOpen = true">Share as a story</button>
    </div>
    <ShareStoryDialog v-model:open="dialogOpen" :story="story" :share-token="allowSharing ? shareToken : null" />
  </div>
</template>

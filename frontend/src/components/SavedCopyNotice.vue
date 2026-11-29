<script setup>
import { computed } from 'vue'
import { savedCopyFrom } from '../services/offlineState'

const time = computed(() =>
  savedCopyFrom.value === null
    ? ''
    : new Date(savedCopyFrom.value).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
)
</script>

<template>
  <!-- Shown while a screen uses a saved copy because the server could not be reached or was slow to answer. -->
  <p
    v-if="savedCopyFrom !== null"
    role="status"
    class="mb-3 rounded-xl border border-gold-100 bg-gold-50 px-4 py-3 text-sm font-semibold text-navy-900"
  >
    Showing what was saved at {{ time }}. It will update when the connection is back.
  </p>
</template>

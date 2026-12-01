<script setup>
import { onMounted, ref, watch } from 'vue'
import { ApiError } from '../api/http'
import { getNudgeTime, setNudgeTime } from '../api/leaderParticipation'
import ToggleSwitch from './ToggleSwitch.vue'

// "Remind me if the line is stuck": a phone push to the leader at a chosen time when the member next in line has not
// shared and others are waiting behind them. It is sent at most once a day, and only when someone really is stuck.
const props = defineProps({ roomId: { type: Number, required: true } })

const DEFAULT_TIME = '18:00'
const state = ref('loading') // loading | ready | error
const time = ref(null) // "HH:mm" or null (off)
const pickedTime = ref(DEFAULT_TIME)
const busy = ref(false)
const message = ref('')
const problem = ref('')

async function load() {
  state.value = 'loading'
  try {
    const data = await getNudgeTime(props.roomId)
    time.value = data.time
    if (data.time) pickedTime.value = data.time
    state.value = 'ready'
  } catch {
    state.value = 'error'
  }
}

async function save(next) {
  if (busy.value) return
  busy.value = true
  message.value = ''
  problem.value = ''
  try {
    const data = await setNudgeTime(props.roomId, next)
    time.value = data.time
    if (data.time) pickedTime.value = data.time
    message.value = data.time ? `You will be reminded at ${data.time} when the line is stuck.` : 'The reminder is off.'
  } catch (e) {
    problem.value = e instanceof ApiError ? e.message : 'This could not be saved. Please try again.'
  } finally {
    busy.value = false
  }
}

const toggle = () => save(time.value ? null : pickedTime.value || DEFAULT_TIME)
const changeTime = () => pickedTime.value && save(pickedTime.value)

onMounted(load)
watch(() => props.roomId, load)
</script>

<template>
  <section v-if="state !== 'error'" class="space-y-3 rounded-[18px] border border-line bg-white p-4" aria-labelledby="nudge-title">
    <h2 id="nudge-title" class="text-xs font-bold uppercase tracking-[2px] text-muted">Reminder when the line is stuck</h2>
    <p class="text-sm text-muted">
      If the member next in line hasn’t shared and others are waiting, you get a phone notification at this time. You
      can exempt them for today right from the board. It’s sent once a day, and only when someone is stuck.
    </p>
    <template v-if="state === 'ready'">
      <ToggleSwitch :checked="!!time" label="Remind me when the line is stuck" :disabled="busy" @toggle="toggle" />
      <div v-if="time" class="flex flex-wrap items-center gap-3 px-2">
        <label for="nudge-time" class="text-sm font-bold text-navy-900">Remind me at</label>
        <input
          id="nudge-time"
          v-model="pickedTime"
          type="time"
          step="300"
          :disabled="busy"
          class="min-h-11 rounded-xl border border-line-input bg-white px-4 text-sm text-navy-900 focus:border-2 focus:border-gold-500 focus:outline-none"
          @change="changeTime"
        />
        <span class="text-sm text-muted">in the platform’s time zone</span>
      </div>
    </template>
    <p v-else role="status" class="text-sm text-muted">Loading…</p>
    <p v-if="message" role="status" class="text-sm font-semibold text-navy-900">{{ message }}</p>
    <p v-if="problem" role="alert" class="text-sm font-semibold text-red-700">{{ problem }}</p>
  </section>
</template>

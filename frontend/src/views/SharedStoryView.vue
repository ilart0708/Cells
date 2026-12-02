<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { ApiError } from '../api/http'
import { getPublicStory } from '../api/sharing'
import AnswerText from '../components/AnswerText.vue'
import { btnOutline, btnPrimary } from '../components/buttonClasses'
import { readOnlineUrl } from '../utils/bible'

// Public page behind a story's QR code. No sign-in. It shows the passage reference, the takeaway and the answer,
// never a name, room, church or date. Search engines are told to stay away.
const props = defineProps({ token: { type: String, required: true } })

const state = ref('loading') // loading | ready | gone | busy | error
const story = ref(null)
let robots = null

async function load() {
  state.value = 'loading'
  story.value = null
  try {
    story.value = await getPublicStory(props.token)
    state.value = 'ready'
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) state.value = 'gone'
    else if (e instanceof ApiError && e.status === 429) state.value = 'busy'
    else state.value = 'error'
  }
}

onMounted(() => {
  robots = document.createElement('meta')
  robots.name = 'robots'
  robots.content = 'noindex, nofollow'
  document.head.append(robots)
  load()
})
onBeforeUnmount(() => robots?.remove())
watch(() => props.token, load)
</script>

<template>
  <main class="bg-brand-backdrop min-h-screen px-4 pt-[calc(2.5rem+var(--safe-top))] pb-[calc(2.5rem+var(--safe-bottom))]">
    <div class="mx-auto w-full max-w-xl">
      <p class="text-center font-heading text-[28px] font-extrabold uppercase tracking-[6px] text-white">CELLS</p>

      <article class="mt-8 space-y-5 rounded-[18px] border border-line bg-white p-6 text-navy-900 shadow-[0_40px_90px_rgba(0,0,0,.55)] sm:p-8">
        <p v-if="state === 'loading'" role="status" class="text-center text-sm text-muted">Loading…</p>

        <div v-else-if="state === 'gone'" role="status" class="space-y-2 text-center">
          <h1 class="font-heading text-xl font-extrabold">This story is no longer available</h1>
          <p class="text-sm text-muted">The author has stopped sharing it.</p>
        </div>

        <div v-else-if="state === 'busy'" role="alert" class="space-y-3 text-center">
          <p class="text-sm font-semibold text-red-700">Too many visits just now. Please wait a minute and try again.</p>
          <button type="button" :class="btnOutline" @click="load">Try again</button>
        </div>

        <div v-else-if="state === 'error'" role="alert" class="space-y-3 text-center">
          <p class="text-sm font-semibold text-red-700">This story could not be loaded.</p>
          <button type="button" :class="btnOutline" @click="load">Try again</button>
        </div>

        <template v-else>
          <div class="rounded-[14px] border border-gold-line bg-gold-50 px-4 py-3">
            <p class="text-xs font-bold uppercase tracking-[2px] text-gold-700">Bible passage · NIV</p>
            <h1 class="mt-1 font-heading text-xl font-extrabold">{{ story.reference }}</h1>
            <a
              :href="readOnlineUrl(story.reference, 'NIV')"
              target="_blank"
              rel="noreferrer"
              class="mt-1 inline-flex min-h-11 items-center text-sm font-semibold underline decoration-gold-500 decoration-2 underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-900"
            >
              Read {{ story.reference }} in the NIV
            </a>
          </div>

          <AnswerText :content="story.content" :takeaway="story.takeaway ?? ''" :highlights="story.highlights ?? []" />
        </template>

        <p dir="rtl" lang="he" class="text-center font-heading text-2xl font-extrabold text-gold-700">
          ישוע המלך
          <span dir="ltr" lang="en" class="sr-only">Jesus is King</span>
        </p>
        <p class="-mt-3 text-center text-xs font-bold uppercase tracking-[1px] text-muted" aria-hidden="true">Jesus is King</p>

        <div class="flex justify-center">
          <RouterLink
            :to="{ name: 'login' }"
            :class="btnPrimary"
          >
            Log in to CELLS
          </RouterLink>
        </div>

        <p class="text-center">
          <RouterLink
            :to="{ name: 'register' }"
            class="inline-flex min-h-11 items-center font-bold underline decoration-gold-500 decoration-2 underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-900"
          >
            Leader? Don’t have a cell yet?
          </RouterLink>
        </p>
      </article>

      <p class="mt-6 text-center font-heading text-[15px] font-bold tracking-[1px] text-gold-500">
        Bringing Every Cell Group Together.
      </p>
    </div>
  </main>
</template>

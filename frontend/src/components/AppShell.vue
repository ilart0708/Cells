<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { RouterLink, RouterView, useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth'
import { useProgressStore } from '../stores/progress'
import { ROLE_LABEL } from '../constants/roles'
import BaseDialog from './BaseDialog.vue'
import CycleIndicator from './CycleIndicator.vue'
import FlameIcon from './FlameIcon.vue'
import LevelBadge from './LevelBadge.vue'
import SavedCopyNotice from './SavedCopyNotice.vue'

const props = defineProps({
  // [{ label, to, alsoActiveOn?, more? }]. alsoActiveOn lists route names (such as a detail page) that keep this
  // item highlighted. more: true keeps the item out of the phone's bottom bar and puts it under a "More" tab
  // (the sidebar on larger screens always lists every item).
  navItems: { type: Array, required: true },
})

const auth = useAuthStore()
const progress = useProgressStore()
const route = useRoute()
const router = useRouter()

const tabItems = computed(() => props.navItems.filter((item) => !item.more))
const moreItems = computed(() => props.navItems.filter((item) => item.more))
const moreOpen = ref(false)

watch(
  () => route.fullPath,
  () => {
    moreOpen.value = false
  },
)

function isCurrent(item) {
  return route.name === item.to.name || Boolean(item.alsoActiveOn?.includes(route.name))
}

const moreActive = computed(() => moreItems.value.some(isCurrent))

function currentState(item, linkIsActive) {
  if (linkIsActive) return 'page'
  return item.alsoActiveOn?.includes(route.name) ? 'true' : undefined
}

onMounted(() => {
  if (auth.role === 'MEMBER') progress.load(auth.user.id)
})

async function logout() {
  progress.reset()
  await auth.logout()
  await router.push({ name: 'login' })
}
</script>

<template>
  <div class="min-h-screen bg-app-bg pt-[var(--safe-top)] md:flex">
    <!-- Keeps scrolled content from showing under the phone's status bar -->
    <div aria-hidden="true" class="fixed inset-x-0 top-0 z-40 h-[var(--safe-top)] bg-white md:hidden"></div>
    <!-- Desktop sidebar: every item -->
    <aside class="hidden w-48 shrink-0 flex-col bg-navy-900 md:flex">
      <div class="px-5 py-6 font-heading text-xl font-extrabold tracking-[4px] text-white">
        CELLS
      </div>
      <nav aria-label="Main" class="flex flex-col gap-1 px-3">
        <RouterLink v-for="item in navItems" :key="item.label" :to="item.to" custom v-slot="{ href, navigate, isActive }">
          <a
            :href="href"
            :aria-current="currentState(item, isActive)"
            :class="[
              'flex min-h-11 items-center rounded-xl px-3 text-sm font-semibold',
              currentState(item, isActive) ? 'bg-gold-500/15 text-gold-500' : 'text-on-navy hover:bg-white/10',
            ]"
            @click="navigate"
          >
            {{ item.label }}
          </a>
        </RouterLink>
      </nav>
    </aside>

    <div class="flex min-w-0 flex-1 flex-col">
      <header class="flex items-center gap-2 border-b border-line bg-white px-3 py-3 max-[380px]:gap-1.5 sm:gap-3 sm:px-4 md:px-8">
        <span class="font-heading text-xl font-extrabold tracking-[4px] text-navy-900 max-[380px]:tracking-[2px] md:hidden">
          CELLS
        </span>
        <div class="flex-1"></div>
        <span class="hidden text-sm font-semibold text-muted sm:inline">{{ auth.user.fullName }}</span>
        <template v-if="auth.role === 'MEMBER' && progress.ready">
          <RouterLink
            :to="{ name: 'member-experience' }"
            :title="`Your level: ${progress.level.name}`"
            class="inline-flex min-h-11 items-center gap-1.5 rounded-full px-1 text-xs font-bold text-navy-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-900"
          >
            <LevelBadge :code="progress.level.code" :size="28" />
            <span class="hidden sm:inline">{{ progress.level.name }}</span>
            <span class="sr-only sm:hidden">Level {{ progress.level.name }}</span>
          </RouterLink>
          <RouterLink
            :to="{ name: 'member-history' }"
            :title="progress.streak === 1 ? '1 devotion in a row' : `${progress.streak} devotions in a row`"
            class="inline-flex min-h-11 items-center gap-1 rounded-full bg-gold-100 px-3 text-xs font-bold text-navy-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-900"
          >
            <FlameIcon :size="16" />
            {{ progress.streak }}
            <span class="sr-only">{{ progress.streak === 1 ? 'devotion in a row' : 'devotions in a row' }}</span>
          </RouterLink>
        </template>
        <span
          class="shrink-0 whitespace-nowrap rounded-full bg-navy-900 px-2.5 py-1 text-xs font-semibold uppercase tracking-wider text-gold-500 sm:px-3"
        >
          {{ ROLE_LABEL[auth.role] }}
        </span>
        <button
          type="button"
          class="min-h-11 shrink-0 whitespace-nowrap rounded-xl bg-navy-900 px-3 text-sm font-bold text-white hover:bg-navy-700 sm:px-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-500"
          @click="logout"
        >
          Log out
        </button>
      </header>

      <main class="flex-1 p-4 pb-[calc(6rem+var(--safe-bottom))] md:p-8">
        <CycleIndicator class="mb-3" />
        <SavedCopyNotice />
        <RouterView />
      </main>
    </div>

    <!-- Mobile bottom tab bar: items marked "more" sit under the More tab -->
    <nav
      aria-label="Main"
      class="fixed inset-x-0 bottom-0 z-30 flex h-[calc(78px+var(--safe-bottom))] border-t border-line bg-white pb-[var(--safe-bottom)] md:hidden"
    >
      <RouterLink v-for="item in tabItems" :key="item.label" :to="item.to" custom v-slot="{ href, navigate, isActive }">
        <a
          :href="href"
          :aria-current="currentState(item, isActive)"
          :class="[
            'flex flex-1 items-center justify-center text-xs font-semibold',
            currentState(item, isActive) ? 'text-navy-900' : 'text-muted',
          ]"
          @click="navigate"
        >
          {{ item.label }}
        </a>
      </RouterLink>
      <button
        v-if="moreItems.length > 0"
        type="button"
        aria-haspopup="dialog"
        :aria-current="moreActive ? 'true' : undefined"
        :class="[
          'flex flex-1 items-center justify-center text-xs font-semibold focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-navy-900',
          moreActive ? 'text-navy-900' : 'text-muted',
        ]"
        @click="moreOpen = true"
      >
        More
      </button>
    </nav>

    <BaseDialog v-model:open="moreOpen" title="More">
      <ul class="space-y-1">
        <li v-for="item in moreItems" :key="item.label">
          <RouterLink :to="item.to" custom v-slot="{ href, navigate, isActive }">
            <a
              :href="href"
              :aria-current="currentState(item, isActive)"
              :class="[
                'flex min-h-11 items-center rounded-xl px-3 text-sm font-semibold text-navy-900',
                currentState(item, isActive) ? 'bg-gold-100' : 'hover:bg-app-bg',
              ]"
              @click="
                (event) => {
                  navigate(event)
                  moreOpen = false
                }
              "
            >
              {{ item.label }}
            </a>
          </RouterLink>
        </li>
      </ul>
    </BaseDialog>
  </div>
</template>

<script setup>
// The CELLS icon inside a turning gold ring. The look comes from /brand-loader.css (public/), which index.html links
// and which the very first screen (before the app starts) shares, so there is only one design to keep up.
// variant "screen": full page on the dark backdrop with the wordmark. variant "inline": small, inside a card or page.
defineProps({
  variant: { type: String, default: 'inline' }, // screen | inline
  text: { type: String, default: '' },
})
</script>

<template>
  <div :class="['brand-loader', variant === 'screen' ? 'brand-loader--screen' : 'brand-loader--inline']" role="status">
    <div class="brand-loader__spinner">
      <svg class="brand-loader__ring" viewBox="0 0 120 120" aria-hidden="true" focusable="false">
        <defs>
          <linearGradient id="brand-loader-gradient" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stop-color="#D4AF37" stop-opacity="0" />
            <stop offset="1" stop-color="#D4AF37" />
          </linearGradient>
        </defs>
        <circle class="brand-loader__track" cx="60" cy="60" r="52" fill="none" stroke-width="5" />
        <circle
          cx="60"
          cy="60"
          r="52"
          fill="none"
          stroke="url(#brand-loader-gradient)"
          stroke-width="5"
          stroke-linecap="round"
          stroke-dasharray="96 231"
        />
      </svg>
      <svg class="brand-loader__icon" viewBox="0 0 48 48" aria-hidden="true" focusable="false">
        <rect x="5.7" y="5.7" width="36.6" height="36.6" rx="9.2" fill="none" stroke="#D4AF37" stroke-width="3.4" />
        <circle class="brand-loader__dot" cx="24" cy="24" r="6.8" fill="#D4AF37" />
      </svg>
    </div>
    <p v-if="variant === 'screen'" class="brand-loader__word">CELLS</p>
    <p v-if="text" class="brand-loader__text">{{ text }}</p>
    <span v-else class="sr-only">Loading</span>
  </div>
</template>

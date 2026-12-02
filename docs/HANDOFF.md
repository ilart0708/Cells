# CELLS - Handoff status (last updated 2 December 2026)

For anyone (or any Claude session, on any account) continuing this work. Read this first. The Roadmap, Product Concept and Design System Guide are the source of truth for product rules. A copy of this note also lives in the Claude Project "Cells" as `claude/CELLS - Handoff Status (28 Nov 2026).md`.

**Rule for every session:** at the end of each piece of work, update this file (and the Project copy) with what changed, what is open and which branch holds it.

## Stack and hosting
- Frontend: Vue 3 + Vite on Netlify (https://cells-alliance.netlify.app). `frontend/netlify.toml` proxies `/api/*` to the backend. **Netlify auto-publish is OFF and the owner has no Netlify credits: the owner publishes the frontend by hand, in bulk.**
- Backend: Spring Boot 4 / Java 21, PostgreSQL (Neon), Flyway, on Render (https://cells-d3m6.onrender.com, free tier, slow to wake).
- Android app: Capacitor 8, `com.cells.app`, same Vue app (`npm run build:native`). After frontend changes run `npm run cap:sync` and rebuild.
- Repo: github.com/ilart0708/Cells. A Claude session pushes feature or release branches only, never `main`; the owner opens and merges the PR.

## Working rules the owner set
- Base work on the Roadmap, Product Concept and Design System Guide.
- Skip backend and frontend tests for now (repo CLAUDE.md).
- Any new endpoint needs a Postman request (folder, then request, with a cURL in the description) in `docs/postman/cells.postman_collection.json`.
- Never paste secrets into chats or Git.
- Claude's sandbox has no network: the backend and frontend cannot be compiled or built there. Code is reviewed by hand. The owner's local build, Render deploy and Netlify build are the real checks. If a build fails, give the log to Claude and fix it on the same branch.
- A Stop hook sometimes claims "unpushed commits". It has been wrong every time; verify with `git ls-remote --heads origin <branch>` against `git rev-parse HEAD`.
- Screenshots for Play are done; the owner does not want them retaken.

## Current state of work (2 Dec 2026)

### Branch `feature/invite-deep-links` (pushed, PR into `main`, NOT built by Claude) - invitation and story links open the app
Scanning an invitation QR code or tapping an invitation/story link opens CELLS when installed, otherwise the website (Android App Links). No backend change, no endpoint (no Postman request).
- `AndroidManifest.xml`: verified https intent filter for `cells-alliance.netlify.app`, paths `/accept-invitation` and `/s/` only.
- `frontend/public/.well-known/assetlinks.json` (served by Netlify): **contains a placeholder fingerprint the owner must replace** with the Play "App signing key certificate" SHA-256.
- `src/services/deepLinks.js` + `main.js`: on the app, `@capacitor/app` `appUrlOpen` and `getLaunchUrl` become an in-app route; only our host and the two paths are accepted; the `#token=` part is passed on untouched.
- `package.json`: added `@capacitor/app` (the lock file already lists it; run `npm install`).
- **Owner steps:** see "Open links in the app" in `docs/android-app.md` (fingerprint, publish Netlify, `npm install`, `build:native`, `cap:sync`, raise `versionCode`, rebuild, test from a Play install).

### Branch `feature/loading-login-age` (pushed, PR into `main`, NOT built by Claude) - spinning loading screen, remember email, 13+ age
Frontend, docs and one Capacitor setting. No backend change, no endpoint (no Postman request).
- **Loading screen:** the CELLS icon (rounded square, gold border, gold dot) inside a turning gold ring. `frontend/public/brand-loader.css` (shared look), `src/components/BrandLoader.vue` (variants `screen` and `inline`), and a static copy inside `#app` in `index.html` so it shows at once while the app starts and the saved login is checked (covers the blank gap after the Android splash). `PageState.vue` and `ListState.vue` now use it instead of plain "Loading…". `prefers-reduced-motion` gets a soft fade instead of a spin. `capacitor.config.json` gets `backgroundColor #071433` so the WebView never flashes white.
- **Save login:** a "Remember my email on this device" box on the login page (ticked by default in the app, off on the website). Only the email is saved (Android Keystore in the app via `secureStore`, localStorage on the web), in `src/services/rememberedLogin.js`. **The password is never stored by the app**; the input fields have proper `name`/`autocomplete` so Android and password managers can offer to save and fill it. Cleared when the box is unticked at sign-in or the account is deleted. The privacy policy says so.
- **13 and over:** privacy policy (intro, Children section, new remembered-email line, date 2 Dec 2026), a new first rule "I am at least 13 years old." in every rules list in `src/constants/communityRules.js` (covered by the existing "I agree" tick, no backend change), and `docs/play-store.md` target age groups 13-15, 16-17, 18+.
- **Owner steps:** merge, `npm run build:native`, `npm run cap:sync`, raise `versionCode`, rebuild, test on the phone; publish Netlify by hand. In Play Console set the target audience to 13+ groups (never under 13).
- **Open:** existing users have not seen the 13+ rule (it appears only on new sign-ups). Confirm the local rules for 13-17 users (for example Philippines Data Privacy Act and parental consent). Decide whether leaders and pastors should stay 18+ (currently the same 13+ rule for all roles).

### Branch `feature/new-splash` (pushed, NOT merged, STACKED on `fix/android-safe-area`, not built by Claude) - new Android splash screen
Assets only, no code, no endpoint (no Postman request). Same navy radial gradient, gold lockup and white CELLS wordmark as before, plus the slogan "Bringing Every Cell Group Together." (Montserrat 700, gold) and faint gold network lines at the sides (Design System, background network). Light and dark use the same artwork.
- Changed: `frontend/assets/splash.png` and `splash-dark.png` (2732x2732) and all 26 `android/app/src/main/res/drawable*/splash.png` files. Those were regenerated by the same cover-and-centre-crop that `@capacitor/assets` uses (checked against an existing file, mean pixel difference 0.01), because the sandbox has no network to run the tool. Network lines were kept inside the centre crop so tall phones do not cut them off.
- **Owner steps:** merge `fix/android-safe-area` first, then this one. Optional: run `npx capacitor-assets generate --android` to regenerate the same files with the official tool. Then `npm run cap:sync`, raise `versionCode`, rebuild and look at the splash on the phone. Android 12 and newer also show a system splash with the app icon before ours; that part comes from the icon, not these files.

### Branch `fix/android-safe-area` (pushed, NOT merged, not compiled or built by Claude) - status bar and bottom bar overlap in the Android app
Found in the owner's phone screenshots (2 Dec): the Android status bar drew over the header ("CELLS", Log out, level pill) and the system buttons drew over the bottom tabs. Cause: with targetSdk 36 the app draws edge to edge and the layout did not leave room for the system bars. Frontend only, no backend change, no endpoint (no Postman request).
- `main.css`: `--safe-top` and `--safe-bottom` (Capacitor 8 injects `--safe-area-inset-*`, `env(safe-area-inset-*)` is the fallback, 0 on desktop).
- `AppShell.vue`: top padding, a white cover strip under the status bar (phone only) so scrolled content never shows beneath it, bottom tab bar grows by the bottom inset, page bottom padding includes it.
- Public pages (login, register, accept invitation, shared story, privacy, delete account) pad top and bottom with the same tokens. `WakeBanner.vue` and `PassageReactions.vue` use the tokens too.
- **Owner steps:** `npm run build:native`, `npm run cap:sync`, rebuild and check on the phone with both gesture navigation and 3-button navigation. If the top is still covered, send a screenshot: the next step is `plugins.SystemBars.insetsHandling` in `capacitor.config.json`. Retake the Play screenshots afterwards (the old captures show the bug).

## Earlier state of work (1 Dec 2026, evening)

### Branch `feature/leader-nudge-edit-window` (pushed, NOT merged, built on `main` after PR #52, not compiled or built by Claude) - three small features
Migrations **V29** (`chain_nudge`) and **V30** (`answer_edit_window`). Deploy the backend first and check Flyway applied both.
1. **Blocked-chain nudge.** `rooms.chain_nudge_time` (default 18:00, null = off, platform time zone). `ChainNudgeScheduler` runs every 5 minutes (`ChainNudgeService.sendDue`): for active rooms whose time fell in the last 3 hours, if today's devotion is open, one member is next in line (ELIGIBLE) and at least one is WAITING, it queues one `CHAIN_BLOCKED` notification to the room's leader (phone push only, no email; once per room per day via the existing unique key). The message names the member and the waiting count; its `blocked_member_id` and `waiting_count` are stored so a late retry never describes a line that has moved. Tapping the push opens `/leader/rooms/{id}/today`. Settings: `GET/PUT /api/v1/leader/rooms/{roomId}/nudge-time` (`{time:"HH:mm"|null}`), shown as "Reminder when the line is stuck" under the board (`ChainNudgeSettings.vue`). The board has a banner with a one-tap "Exempt {name} for today" (uses the existing exemption endpoint). Account deletion also deletes notifications that name the deleted member. A real one-tap button inside the notification itself would need native Android notification actions (not built): the tap opens the board where the button is.
2. **Most-reacted parts.** `GET /api/v1/leader/rooms/{roomId}/devotions/{devotionId}/most-reacted` (top 5 passages by number of reactions, removed answers left out, never who reacted). `MostReactedPanel.vue` sits above the Group summary editor on the leader's answers page, with "Add to summary", which appends the quote to the summary draft (`GuidanceEditor` now exposes `append`); it is not saved until the leader saves.
3. **Fix a mistake (5 minutes).** `PUT /api/v1/member/rooms/{roomId}/submissions/{submissionId}` (`SubmissionEditService`, window in `SubmissionEditPolicy`). The author only, not a removed answer, within 5 minutes of `submitted_at`. Content, takeaway and highlights change; EXP, turn order, notifications, the sharing choice and link do not. If the text changed, reactions to selected parts are deleted (their positions no longer match); whole-answer reactions stay. `devotion_submissions.edited_at` is set, and other members and the leader see "Edited". `SubmissionResponse` has new last fields `editSecondsLeft` and `editedAt`; `MemberSubmissionResponse` has `edited`; `LeaderSubmissionResponse` has `editedAt`. Frontend: `AnswerEditPanel.vue` on "You shared your understanding" (button with a countdown, then `SubmissionForm editing`). The sharing wording ("can't be edited or deleted") now says "you can fix a mistake for 5 minutes". This answers open question 10 for members; deleting is still not possible and the leader still cannot edit.
- **Postman** folder "Leader nudge, most-reacted parts, fix a mistake". Privacy policy and `docs/play-store.md` updated.
- **Open.** Nothing here was compiled or run. Try on a real phone: the push at the chosen time (needs Firebase push enabled on Render), the countdown, and Add to summary. Ideas not built: a leader setting for the 5-minute length, a separate nudge text for when several people are stuck.

## Earlier work (1 Dec 2026)

- **QR link lands on login (found 1 Dec).** The owner scanned a story QR and got the login page. The route `/s/:token` is correct and public in the code on these branches, but the website on Netlify is a build from before them: an unknown path falls through to the login redirect. Fix = merge and deploy backend (public GET `/api/v1/public/shared/{token}`, Flyway V27), then publish the frontend on Netlify. Quick check after publishing: open `<site>/s/abc` (should show "This story is no longer available", not the login page). The public page now also has a "Log in to CELLS" button above "Leader? Don't have a cell yet?" (commit on `feature/share-story`, merged into `feature/passage-reactions`).

### Branch `feature/passage-reactions` (pushed, NOT merged, STACKED on `feature/share-story`, not compiled or built by Claude) - react to selected words
Merge `feature/share-story` first (this branch uses migration V28 after V27 and edits the same answer files). The owner removes the Download button from `ShareStoryDialog.vue` himself.
- **What it does.** A member selects words in a fellow member's shared answer; a wheel with the four reactions (Amen, Encouraged, Helpful, Praying) appears; one tap reacts to just that part. Selection snaps to whole words. Phone: the wheel is a bar at the bottom of the screen (the phone's own Copy menu sits above a selection); computer (640px+): it floats next to the selection. Reacted parts are listed under the answer as a quote with counts ("Members reacted to"); "Take back my reaction" removes one's own.
- **Rules.** Same as whole-answer reactions (room member, not your own answer, not removed, only after you could read the answers) plus: passage inside the text and not blank, max 300 characters, max 3 different passages per person per answer (answer row locked while counting). Counts only, never names. The author sees the counts on their own answer. Not on the story picture or public page. The answer's author gets the existing phone-only notification (`ANSWER_REACTED`, "Someone reacted to your understanding"), at most one per answer and never naming who reacted, so a passage reaction after a whole-answer reaction does not notify again. The room's leader can react to passages too (`LeaderPassageReactionController`, PUT/DELETE `/api/v1/leader/rooms/{roomId}/submissions/{submissionId}/passage-reactions`; `LeaderSubmissionResponse` now has a last field `passages`; the leader's answers page uses `PassageReactions role="leader"`).
- **Backend.** `V28__passage_reactions.sql`; package `reaction/`: `PassageReaction`, `PassageReactionRepository`, `PassageReactionService`, `PassageReactionSummary`, `PassageReactionRequest`, `MemberPassageReactionController` (`/api/v1/member/rooms/{roomId}/submissions/{submissionId}/passage-reactions` GET, PUT, DELETE `?start=&end=`). `ReactionService.checkedForMember` is now package-visible. `MemberSubmissionResponse` has a new last field `passages` (empty for removed answers), filled by `SubmissionReadService`. Offsets are UTF-16 positions in the saved (trimmed) answer text, like highlights.
- **Frontend.** `components/PassageReactions.vue` (wraps `AnswerText`; reads the selection via `selectionchange`, only trusts it when the shown text equals the answer text), `snapToWords` in `utils/highlights.js`, API in `api/reactions.js`, used in `SubmissionsPanel.vue` and the own-answer card of `MemberCurrentDevotionView.vue`. `AnswerText.vue` marks its text with `data-answer-body`.
- **Postman** folder "Passage reactions (react to selected words)". Privacy policy and `docs/play-store.md` updated.
- **Owner steps.** Deploy the backend before the frontend; check Flyway applied V28; `.\mvnw.cmd -q -DskipTests compile`; publish Netlify by hand; `npm run cap:sync` for the app.
- **Open / try on a real phone.** Text selection inside the Android app (long-press handles, bottom bar placement, keyboard-less selection) is untested; expect a round of fixes. Possible later: a separate notification type for passage reactions, mark reacted parts inside the text itself.

## Earlier work (30 Nov 2026)

### Branch `feature/share-story` (pushed, NOT merged, not compiled or built by Claude) - share an answer as an Instagram/Facebook story
Member view. A shared answer can become a 1080x1920 story picture with the CELLS logo, the passage reference (labelled NIV, no verse text: NIV is copyrighted) and the answer, never a name, room or church.
- **Consent (option B).** The author ticks "Allow sharing outside CELLS" when submitting (UNTICKED by default) and can switch it off later (own answer, "You shared your understanding" card). Only answers with a share token show a Share button to other members; others say "The author keeps this inside CELLS."
- **Backend.** Migration `V27__answer_public_sharing.sql` (`allow_public_share`, `share_token`, CHECK that they agree, unique index). Token = 32 random bytes base64url, exists only while sharing is on; switching off, leader removal (`DevotionSubmission.moderate`) or account deletion kills the link. New package `sharing/` (`MemberSharingController` PUT/DELETE `/api/v1/member/rooms/{roomId}/submissions/{submissionId}/sharing`, `PublicStoryController` GET `/api/v1/public/shared/{token}`, anonymous, `no-store`, `X-Robots-Tag: noindex, nofollow`). `SecurityConfig` permits that one GET; `RateLimitFilter` limits it per IP. Submit request takes optional `allowSharing`; answer responses carry `allowSharing` and `shareToken` (members see others' tokens only for opted-in answers).
- **Frontend.** `SubmissionForm.vue` checkbox; `AnswerSharePanel.vue` (switch + button), `ShareStoryDialog.vue` (preview, Share, Save picture); `SubmissionsPanel.vue` Share button (new `reference` prop); public page `views/SharedStoryView.vue` at `/s/:token` (noindex meta, NIV link, Hebrew ישוע המלך "Jesus is King", link "Leader? Don't have a cell yet?" to `/register`). Picture drawn on the device with canvas: `utils/storyCard.js`; own QR encoder `utils/qr.js` (no package could be installed; decoded OK with OpenCV); `utils/shareImage.js` (Web Share API, download fallback, Capacitor on Android). The QR is added only when the answer is too long to fit.
- **Hebrew** appears on the card footer and the public page. **Privacy policy** and `docs/play-store.md` (Data safety) updated.
- **Postman:** folder "Sharing outside CELLS (story pictures)" with cURLs; the submit request now has `allowSharing`.
- **Owner steps.** (1) Deploy backend (Render) BEFORE the frontend and confirm Flyway applied V27. (2) Compile: `.\mvnw.cmd -q -DskipTests compile`. (3) `npm install` in `frontend` (new `@capacitor/filesystem` and `@capacitor/share`, ^8.0.0 assumed; the lockfile is not updated, commit it), then `npm run cap:sync`, raise `versionCode`, rebuild. (4) Set `VITE_PUBLIC_SITE_URL` if the site address changes (`.env.native`). (5) Publish Netlify by hand.
- **Download button (30 Nov, later).** Renamed from "Save picture". On the website it downloads the PNG; in the app a web download does nothing, so it opens the system share sheet (pick Save image or Photos). Still to try on a real phone.
- **Open.** The second feature the owner mentioned was never described. Android share not tried on a real phone. If the Vue build fails, send the log and fix on this branch.

## Earlier work (28 Nov 2026)

### Branch `perf/frontend-cache` (pushed, NOT merged; built on `main` after PR #46) - performance Phase 2
Frontend only, no backend change, no new endpoint (so no Postman request). Not compiled or built by Claude; the cache rules were sanity-checked with a throwaway Node script (not committed, tests are skipped per CLAUDE.md).
- **Where:** `src/services/dataCache.js` (policy list + storage), `src/services/offlineState.js`, `src/components/SavedCopyNotice.vue` (banner in `AppShell`), and `request()` in `src/api/http.js`. `main.js` passes `getUser`; `stores/auth.js` wipes/purges the cache.
- **Rules the owner set:** cache room lists and details, room names, roster, devotion history and passages, Bible books, level/XP summary. **Never** answer text, tokens or credentials. Only LEADER and MEMBER roles; ADMIN and PASTOR data is never saved (their endpoints are simply not in the list). Entries are per user id in memory + localStorage (works in the web and in the Android WebView; max 80 entries per user, 250k chars each).
- **How it behaves:** slow-changing screens (room lists/details, devotion lists, history, experience, history summary, member rooms) are reused for 30 s without asking the server; the Bible book list for a day. Live screens (leader dashboard, roster, leader participation/today, member today devotion) always ask the server first. If the server cannot be reached, or has not answered in 4 s, and a saved copy exists, the screen shows it and a gold notice says "Showing what was saved at HH:MM. It will update when the connection is back."; the real answer still refreshes the saved copy. Any successful write clears that person's saved copies (so a screen never shows a stale result of their own action). Logout, a dead session (401) and login by another person wipe/purge the saved copies.
- **Deliberately not cached:** `/…/submissions`, `/member/rooms/{id}/participation/today` (contains the member's own answer text), reactions, reports, guidance/summary, the growth board, everything under `/admin` and `/pastor`.
- **Known limit:** offline reading works while the session is alive (signal drops, slow Render wake-up). Opening the app with no connection at all still shows the login screen, because the access token and user profile are kept in memory only. Supporting that would mean persisting the user profile and allowing an "offline session" (a security decision for the owner).
- To add a screen to the cache, add its path pattern to `RULES` in `dataCache.js` (never anything that returns answer text).
- Needs a new Android build (`npm run cap:sync`, raise `versionCode`) and a Netlify publish. Works with the old backend; the ETag/304 and dashboard endpoint from `perf/backend-etag-dashboard` (already merged, PR #46) make it cheaper.

### Merged (PR #46): `perf/backend-etag-dashboard` - performance Phase 1
Part of the performance plan the owner approved on 29 Nov 2026: Phase 1 (backend) first, then Phase 2 (frontend cache with offline reading). Not compiled or built by Claude.
- **Conditional GET.** `security/HttpCacheFilter` (a `ShallowEtagHeaderFilter`) puts an ETag on every successful GET under `/api/v1` except `/api/v1/auth/*`, with `Cache-Control: private, no-cache` and `Vary: Authorization`. An unchanged answer returns an empty 304; browsers and the Android WebView revalidate by themselves, so no frontend change is needed. The controller still runs (the database is still read): it saves payload and parsing, not queries. Spring Security's default `no-store` header is switched off in `SecurityConfig` because it stops ETags from being created; the filter sets `no-store` for every non-GET and every auth path instead. **If any response header or CORS behaviour looks odd after deploy, check this filter first.**
- **Leader dashboard in one call.** `GET /api/v1/leader/dashboard` (`LeaderDashboardController` / `LeaderDashboardService` / `LeaderDashboardResponse`) returns up to 20 active rooms, each with `room` and today's `board` (null if that room failed), plus `hasMore`. It calls the existing `LeaderParticipationService.board` for each room, so the eligibility rules stay in one place; it removes the 21 HTTP round trips, not the per-room queries. `LeaderDashboardView.vue` uses it and falls back to the old calls if the endpoint returns 404 (website published before the backend). Remove that fallback later.
- `GET /bible/books` sends `Cache-Control: private, max-age=86400`. Open reports per room are capped at 100. `server.compression.enabled=true`.
- Reviewed and unchanged: the pastor/admin statistics already batch by id lists (no N+1), and every list that can grow (rooms, members, devotions, history, admin lists) is already paginated. Remaining unpaged endpoints are bounded (room roster, a day's answers, a member's rooms).
- Postman folder "Performance (conditional GET and dashboard)" with cURLs. Deploy: backend (Render) before the frontend (Netlify).
- **Phase 2 is the branch above.** Original plan: frontend cache with stale-while-revalidate and offline reading for leader and member screens. Rules the owner set: cache room list, room names, roster, devotion history and past passages, Bible books, level/XP summary. Never cache answer text, tokens or credentials. Cache is cleared on logout and keyed by user id. Admin data stays in memory only (not written to the device). Whose-turn screens keep short polling and are never served from the persistent cache alone.

### Merged: `feature/notification-icon` (carried the stacked leader-dashboard, level-badges, reactions and highlights branches)
### Merged into `main` on 27 Nov 2026 (PRs #41 to #44)
All of the stacked branches below are merged. PR #44 contained the whole stack, so none of them needs a separate merge, and the branches can be deleted. None of this was compiled or built by Claude: check the Render build log and the next Netlify build, and fix any small errors on a new branch.

**Deployment status of this batch is not recorded here.** Open item 1 says what to confirm. Note that the new frontend needs the new backend; old frontend plus new backend is safe.

#### PR #44 `feature/notification-icon` (built on `feature/leader-dashboard-status`)
Android only: `res/drawable/ic_stat_cells.xml` (white CELLS mark on transparent), `res/values/colors.xml` (navy accent) and two Firebase `default_notification_*` meta-data entries in `AndroidManifest.xml`, so push notifications no longer show the launcher icon as a white square. Needs `npm run cap:sync` and a rebuild; check on a real phone by sending a test push (see `docs/android-app.md`).

#### PR #43 `feature/leader-dashboard-status`
Frontend only. The leader dashboard (`views/LeaderDashboardView.vue`) was just a welcome card and a button. It now shows, for each active room (up to 20): room title, today's devotion, a "Participation today" progress bar (exempt members not counted), whose turn it is, a warning when the line is stuck on a disabled account, and every member with number, name and status pill (Submitted, Their turn, Waiting, Exempted). Top tiles: active rooms, members, shared today, still to share. Buttons: Today's board, Open room, All my rooms. It reuses `GET /leader/rooms` and `GET /leader/rooms/{id}/participation/today` (one call per room, on load and every 30 s while the tab is visible), so no backend change and no Postman request. `PlaceholderDashboard.vue` is no longer used by the leader.

#### PR #42 `feature/level-badges-header`
Frontend only, no backend or database change, so no Postman request.
- `LevelBadge.vue`: round badge icons for the five levels (Seed, Sprout, Branch, Tree, Fruitful), grey when locked. Used on the Experience page (big on the hero card, one per row of the ladder) and in `GrowthLevelPill`.
- Member header (`AppShell.vue`): order is Name, level badge, streak flame, role, Log out. Badge links to Experience, streak links to History. Streak = the longest current streak (devotions in a row) across the member's active rooms. Data comes from the existing `/member/experience` and `/member/participation/summary` through `stores/progress.js` (reset on logout, refreshed after sharing an answer). Other roles keep the old header.

#### PR #41 `feature/answer-reactions` (includes `feature/answer-highlights`)
Members and the room's leader can react to a shared answer with Amen 🙏, Encouraged 💛, Helpful 💡 or Praying 🕊️.
- Rules (owner chose "B"): a member can react once they could read the answers (shared their own, exempt, or day over); the leader any time in their own active room. One reaction per person per answer, tapping another changes it, tapping the same takes it back. Not on your own answer or a removed answer. Counts are shown, who reacted is never returned. No EXP, no notifications.
- Migration `V25__answer_reactions.sql` (unique per answer and user, cascades on answer or account delete). Package `reaction/` (`ReactionService`, upsert is one atomic SQL statement). Endpoints `PUT/DELETE /member|leader/rooms/{roomId}/submissions/{id}/reaction` return `{counts, mine}`; answer lists now carry `reactions`.
- Frontend: `ReactionBar.vue` under every answer (member panel and leader answers), `api/reactions.js`, `constants/reactions.js`. Postman folder "Reactions (shared answers)". Privacy policy and Play docs updated.

#### `feature/answer-highlights` (merged as part of PR #41)
Members can mark key sentences in their own answer and add a one-line key takeaway; the leader and the other members see them.
- Migration `V24__answer_highlights.sql`: `devotion_submissions.takeaway` (200) and `highlights` (text "start-end,start-end"). Additive, so the live website keeps working after the backend deploys.
- `POST .../submissions` accepts optional `takeaway` and `highlights` (max 5 non-overlapping character ranges of the trimmed answer, checked by `Highlights.validated`, 400 with `errors.highlights`). Written once with the answer, never edited. A leader removing a reported answer clears both.
- Answer responses (own, room list, leader list) now include `takeaway` and `highlights`.
- Frontend: highlight tool and takeaway box in `SubmissionForm` (select text, tap Highlight; editing the text clears the marks), new `AnswerText.vue` used everywhere an answer is shown, `utils/highlights.js`. Privacy policy sentence and Postman submit request updated.

### Merged and deployed: `release/self-registration-and-rules` (PRs #39 and #40)
The backend is deployed on Render (owner confirmed 26 Nov). Netlify publish is still manual and pending, so "Create your group", the rules checkbox and the "not verified" label are not on the website until the frontend is published. After the website is published, make `acceptRules` required again.

### Release details: self-registration and rules (merged)
It supersedes `feature/leader-self-registration` and `feature/rules-on-invitation` (older, can be deleted).

1. **Leader self-registration** (`POST /api/v1/auth/register-leader`, public, rate-limited):
   - A leader creates their own group without an invitation: name, email, password, church name, pastor name (required, typed text, not an account), optional pastor email (admin only), and a required "I agree" to community rules.
   - Always creates a NEW church (never joins one by name). The church starts "not verified". `churches` gains `self_registered`, `verified`, `pastor_name`, `pastor_email` (migration `V23__self_registered_churches.sql`; name uniqueness now only for admin-created churches).
   - Limits while unverified: 3 active rooms, 30 members (pending member invitations count). See `church/UnverifiedLimits`.
   - Admin: `PUT /api/v1/admin/churches/{id}/verification` and a Verify / Remove verification button on Church Management. Leader list marks "(not verified)". Leader and members see "Pastor: Name · not verified" under the room title.
   - Deleting the last leader of a self-registered church also removes the typed pastor name and email.
   - Public page `/register` ("Create your group"), linked from the login page.
2. **Community rules on invitation accept:** the accept-invitation page shows role-specific rules (member, invited leader, pastor) with an agree checkbox and sends `acceptRules`. **The server treats `acceptRules` as optional on `/invitations/accept`** so the website currently live on Netlify (which does not send it) keeps working. Make it required again (`@AssertTrue` in `AcceptInvitationRequest`) only after the new frontend is published. Accounts that existed before this have not seen the rules.
3. Privacy policy, delete-account page, `docs/play-store.md` and Postman were updated to match.

### Earlier work already merged
Phase 9 (daily cycle and notifications), Capacitor app, Firebase push, hardening, privacy policy edits and reports text (PRs #37/#38), leader dashboard placeholder removed, Play Store answers in `docs/play-store.md`.

### Branch `feature/reaction-push-notification` (NOT merged, NOT deployed; built on `main`)
Backend only, no frontend change and no new endpoint, so no Postman request. When someone reacts to a member's shared answer, the author gets a phone push: "Someone reacted to your understanding" (body: room label and passage). It never says who reacted or which reaction. Tapping it opens `/member/rooms/{roomId}/devotions/{devotionId}`.
- Migration `V26__reaction_notification_type.sql` adds `ANSWER_REACTED` to `chk_notifications_type`. Additive.
- `NotificationType.ANSWER_REACTED`, a message in `NotificationMessages`, `NotificationService.answerReacted(roomId, devotionId, authorId)`, called from `ReactionService` after a member or leader reaction. Push only: `NotificationDispatcher` skips email for this type.
- One push per answer: the unique key (user, type, room, devotion, day) stores it once, so a second reactor, a changed reaction or remove-and-add never sends another. Disabled accounts are skipped.
- Not compiled or built by Claude. Deploy order: merge, let Render deploy, check the log that Flyway applied V26. No frontend publish needed, but the Android app needs push enabled on the phone to receive it.

## Google Play status
- Done: privacy policy and delete-account pages, Data safety and store listing drafts (`docs/play-store.md`), graphics and 8 screenshots (delivered as a zip), tester invitation message.
- Launcher icon and splash exist (`frontend/assets`). Notification icon added on `feature/notification-icon`. Still to do: signed `.aab` (`docs/android-app.md`); create test accounts for Google's App access; start the closed test (12 testers opted in for 14 days; personal account created after 13 Nov 2023); then apply for production.
- 28-29 Nov 2026: the owner paid the $25 and is waiting for the Play Console account to be verified; test accounts (leader and member in "CELLS Review Church - Review Room") are created. Plan: upload the current build to a closed test as soon as the account is approved (starts the 14-day clock), ship the performance work later as `versionCode` 2. The owner is upgrading Netlify to Personal for one month to publish the frontend (`CELLS_PROXY_SIGN_SECRET` confirmed with Runtime scope). Email stays off during the test (invitation links are copied by hand; Render free blocks SMTP ports, so real mail needs Render Starter or an HTTP mail API).
- Before submitting: `APP_RATE_LIMIT_DEBUG` must be off on Render.

## Open items
0. Performance work: merge `perf/backend-etag-dashboard` after `feature/notification-icon`, check Render, then Phase 2.
1. Publish the frontend on Netlify (owner, manual, in bulk). Afterwards make `acceptRules` required on the server. Merge and deploy `feature/notification-icon` (it includes `feature/leader-dashboard-status`, `feature/level-badges-header`, `feature/answer-reactions` and `feature/answer-highlights`) before or together with that publish.
- Launcher icon and splash exist (`frontend/assets`). Notification icon merged in PR #44. Still to do: signed `.aab` (`docs/android-app.md`); create test accounts for Google's App access; start the closed test (12 testers opted in for 14 days; personal account created after 13 Nov 2023); then apply for production.
- Before submitting: `APP_RATE_LIMIT_DEBUG` must be off on Render.

## Open items
1. Deploy and publish. Confirm that Render deployed `main` after PR #44 and that the log shows Flyway applied V24 and V25. Then publish the frontend on Netlify (owner, manual, in bulk) and make `acceptRules` required on the server. Until the publish, none of these are on the website: Create your group, the rules checkbox, the "not verified" label, highlights, reactions, level badges, the new leader dashboard. For the Android app, run `npm run cap:sync` and rebuild to include the notification icon.
2. Rate limiter: DONE. The owner verified on 27 Nov 2026 that Render has `APP_RATE_LIMIT_CLIENT_IP_HEADER=CF-Connecting-IP`, that `APP_RATE_LIMIT_NETLIFY_SIGN_SECRET` matches the Netlify variable, and that `APP_RATE_LIMIT_DEBUG` is not set (debug off). Optional re-test: 12 wrong logins in a row should end in 429.
3. `fix/android-allow-backup` (`android:allowBackup="false"`) if not merged yet.
4. Real SMTP and a custom domain (`MAIL_ENABLED=false` on Render); Android App Links for invitation links.
5. Push retry can duplicate a notification on a second phone when one phone's send fails.
6. One moderate Dependabot alert on the default branch.
7. Self-registered groups: no real pastor verification yet (needs working email). Reports go to the room's leader only; there is no per-user block.
8. Roadmap Phase 10 (audit log, CI, further hardening) not started beyond the above.

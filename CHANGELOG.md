# Changelog

## [7.10.1]

- perf: isolate per-row todo mutations, snackbar actions, and edit modals so updates only re-render the affected row; batch `HabitGraph` layouts and lazy-mount closed overlays
- perf: parallelize startup auth/settings loading and notification sync, cache formatters and filters, animate planner drags without re-renders, and speed up notes and graph rendering
- fix(theme): mount `PaperProvider` above `ColorPaletteProvider` so theme-referenced colors follow dark mode

## [7.10.0]

- fix(wear): add an always-visible Sync button to the Quick Capture tile (highlighted amber when captures are queued), auto-sync pending todos when opening the watch app or receiving credentials, and serialize queue flushes via `PendingTodoSyncer`
- chore(wear): remove the OpenAI watch assistant from the watch and phone apps so the Quick Capture tile focuses on Add a todo, Pin, and Sync

## [7.9.0]

- feat(pins): other apps can arm a pin through the content provider's `arm_pin` call, with their own repeat interval and a key that restarts an unfinished pin instead of stacking another (see docs/intents.md)

## [7.8.0]

- feat(android): choose the capture template from the quick capture dialog — tap the title to switch templates; the Quick Settings tile and launcher shortcut reopen on the last one picked
- feat(android): the Quick Settings capture tile uses the Mova check-mark glyph instead of a generic plus

## [7.7.0]

- feat(todos): every todo row now shows Done and Reschedule as single-press icons next to the menu, so the most common quick actions no longer need a swipe or the overflow menu

## [7.6.2]

- fix(web): stop todo-row menus from stealing focus and auto-scrolling the search list while typing

## [7.6.1]

- feat(icon): round the corners of the desktop icon and web favicon

## [7.6.0]

- feat(search): hide completed todos from search results by default, with a toggle to show them
- feat(desktop): package the web export as a Linux desktop app (Electron shell with a .desktop entry and icons)

## [7.5.1]

- fix(agenda): carry overdue scheduled and deadline items onto today in the day view again; newer servers treat a one-day range without an explicit placement as original-date-only, which hid them

## [7.5.0]

- feat(notes): show backlinks like org-roam's backlinks buffer, with the outline path and a rendered preview of every place a note is linked from, plus unlinked references (previews and unlinked references need org-agenda-api 4.9.0)
- feat(notes): add a note graph modeled on org-roam-ui, with degree-colored nodes, zoom-dependent labels, neighbor highlighting, local graphs by neighbor depth, directory, orphan and parent-link filters, search, and a preview sidebar with history on wide screens (needs org-agenda-api 4.9.0)

## [7.4.0]

- feat: links in todo and habit titles are tappable, showing an org link's description instead of its raw [[url][description]] syntax
- feat: links in a todo's body appear as tappable chips under the body editor

## [7.3.0]

- feat(notes): add a Notes tab that lists and searches every org file and ID'd heading on the server, sorted by recency, title or how often each is linked
- feat(notes): read a note with foldable headings, followable links, and Linked from / Links to sections that show the line each backlink comes from (needs org-agenda-api 4.8.0)

## [7.2.1]

- fix(android): update and complete todos from EVA and other apps on servers that predate strict lookups, which rejected every update_todo, including the production server
- feat(eva): trust the verified EVA app by default so it needs no Mova permission prompts to read or change todos, with a Let EVA use Mova switch in Settings to opt out

## [7.2.0]

- feat(android): serve EVA's installed-extension protocol natively, so EVA can read, create, complete, reschedule and delete todos while the phone is locked, with authenticated callers, per-action grants, idempotent invocation ids, and results that say completed only when the server confirms
- feat(intents): run reads and writes synchronously through the content provider's call() for apps granted the new WRITE_TODOS permission, working while locked and returning completed, uncertain or not-sent outcomes instead of a toast
- fix(android): never report or repeat a write whose outcome is uncertain, and keep the stored login when the keystore hiccups while the phone is locked
- feat(intents): let the invisible mova:// dispatcher run over the lock screen
- feat(web): package the web export for static hosting

## [7.1.1]

- fix(search): render search results as a bounded page that grows on scroll instead of mounting every match, so clearing or broadening a filter no longer flashes through the whole list; the results also wait for saved settings so habits stop popping in after the first paint

## [7.1.0]

- feat(intents): expose window-habit identity, query-date completion, current-day requirement, and the full structured habit summary through the read-only content provider
- feat(intents): execute native create, complete, update, reschedule, delete, and refresh actions immediately so trusted automation can run unattended

## [7.0.1]

- feat(intents): let authorized apps discover capture template keys and prompt schemas through the read-only content provider, then file with a selected template through `mova://create`

## [7.0.0]

- feat(intents): add a documented `mova://` API for creating, completing, updating, rescheduling, deleting, opening, searching, and refreshing todos and agendas
- feat(android): require confirmation before external apps mutate todos by default, with an explicit setting for trusted headless integrations
- feat(android): expose permission-protected agenda and todo queries through a read-only content provider, including local search fallback for older servers

## [6.23.4]

- fix(pins): request notification permission before pinning and report blocked pin channels; restore unfinished pin notifications after dismissal, app resume, and app updates, while keeping snoozed pins visible until Done
- fix(pins): fall back to inexact reminders when Android has not granted exact alarm access, preventing timed pin setup from failing

## [6.23.3]

- fix(widget): attach agenda collection updates to the widget root so launchers can apply them asynchronously; completing items updates the visible list while retaining its scroll position

## [6.23.2]

- fix(widget): keep the agenda list and adapter in place on Android 12+ when completing items, avoiding list reload flashes; remove the extra completion-header redraw while preserving error feedback

## [6.23.1]

- fix(wear): the Quick Capture tile's mic button is back — three minimum-size buttons could not fit the tile's bottom slot, so the mic and pin were clipped off-screen; capture now owns the edge button and the assistant and pin shortcuts sit above it

## [6.23.0]

- feat(completion): "Day Ends At" now follows the server's `org-extend-today-until` (org-agenda-api 4.6.0+), so the org config is the single source of truth for when the day ends; the on-device picker remains only for servers that report no value

## [6.22.1]

- fix(wear): the Pins tile no longer stays stuck on "Open Mova on phone to sync" — the phone pushes presets on every launch (not just when the Pins tab is opened) and the tile reads the persisted preset data item directly when its local copy is empty

## [6.22.0]

- feat(completion): new "Day Ends At" setting extends the day past midnight (like org-mode's `org-extend-today-until`), so a task completed at 1am counts for the previous day unless you pick a date yourself
- feat(capture): the quick capture bar now offers every template — picking one that needs more than a single field carries your typed text into the full capture screen instead of hiding the template

## [6.21.0]

- feat(wear): dedicated Pins tile — preset chips live directly on the tile so arming a reminder is a single tap from the carousel, with in-tile Pinned/unreachable feedback and an edge mic button for freeform voice pins

## [6.20.0]

- feat(pins): pins armed without an explicit time now use a configurable default reminder (15 min) so every pin actively alerts; escalation alerts re-post as fresh heads-up notifications, and quick +5/+30 minute snoozes are available from the notification and the app

## [6.19.0]

- feat(pins): persistent "don't forget" reminders — pins hold an ongoing notification until marked done, with an optional escalation timer that starts alerting loudly at the deadline; arm them from preset chips or freeform text in the new Pins tab, or one-tap/by-voice from the Wear OS tile

## [6.18.2]

- fix(capture): make every unsynced-capture action visibly responsive with labeled controls, progress states, result feedback, and duplicate-action prevention

## [6.18.1]

- fix(capture): retry every unsynced capture independently so one temporary failure cannot block the rest, and repair the unsynced-captures layout on phones

## [6.18.0]

- feat(capture): send an unsynced capture to the share sheet (so it can reach a desktop, email, or any other app) or open it as a prefilled GitHub issue, so its text is never lost to a discard

## [6.17.0]

- feat(capture): manage unsynced captures from a dedicated Settings view showing queued time, attempts, and last error, with explicit confirmation before discarding (replaces the inline discard from 6.16.2)

## [6.16.2]

- feat(capture): discard a pending capture that keeps failing, instead of it sitting in the queue forever
- fix(a11y): announce bottom tab buttons by name — they were icon-only with no accessible label
- fix(e2e): repair the detox suite so scheduled runs pass again

## [6.16.1]

- fix(edit): list completed states above active ones in the state-change modal
- fix(e2e): compile detox tests with the e2e tsconfig so scheduled E2E runs work again

## [6.16.0]

- feat: sync the color palette through the server so it is stored in the org repo and shared across devices
- feat(edit): group the state-change modal by active vs completed states

## [6.15.1]

- fix(widget): apply agenda widget updates to the live view in place (partiallyUpdateAppWidget) so completing an item no longer flashes the widget

## [6.15.0]

- feat(android): add a Mova Capture launcher icon and allow quick capture and voice capture from the lock screen
- fix(widget): skip agenda widget redraws when nothing visible changed so refreshes stop flickering the launcher
- fix(edit): keep read-only org properties like CATEGORY out of the property editor

## [6.14.2]

- fix(planner): allow shifted events to move into an adjacent day

## [6.14.1]

- fix(planner): replace the duration stepper with cutoff and target time pickers, default shifts later, and support shifting in either direction

## [6.14.0]

- feat(planner): shift all unfinished timed events at or after a selected cutoff earlier by a shared duration, with an affected-count preview and explicit confirmation

## [6.13.3]

- fix(agenda): keep habit times as date-specific day-planning metadata instead of changing recurring schedules

## [6.13.2]

- fix(widget): constrain the native agenda collection overlay to the rendered widget bounds so launcher host-size mismatches cannot bleed rows outside the rounded surface

## [6.13.1]

- fix(agenda): include required habits and overdue items in the day planner queue and allow timed items to be dragged to a new time

## [6.13.0]

- feat(agenda): add a single-day planning view with timed items beside a draggable queue of date-only scheduled tasks, snapping drops to 15-minute slots
- feat(android): add a Quick Capture settings tile

## [6.12.4]

- fix(widget): clip the native agenda collection overlay to its measured viewport so rows cannot paint under the header or beyond the widget surface

## [6.12.3]

- fix(widget): use the full padded agenda list area while retaining rounded-surface overflow clipping

## [6.12.2]

- fix(widget): honor launcher-provided Android 12 sizes when min/max bounds form an invalid foldable widget size

## [6.12.1]

- fix(state): use state badges for one-tap changes and reserve radio buttons for custom-date selection

## [6.12.0]

- feat(state): add one-tap quick-set actions that apply a state without a custom effective date

## [6.11.0]

- feat(widget): add persisted Tasks and Habits tabs to the agenda widget
- feat(widget): show scheduled and deadline dates/times beneath item titles
- feat(widget): show two agenda cards per row when the widget is at least 420dp wide

## [6.10.1]

- fix(widget): keep the agenda collection overlay above the rounded bottom corners without collapsing the list

## [6.10.0]

- fix(widget): restore the agenda list after the v6.9.2 layout regression
- feat(widget): add typed and voice quick-capture actions to the agenda widget header

## [6.9.2]

- fix(widget): keep agenda items within the rounded widget surface below the header

## [6.9.1]

- fix(android): preserve Expo's manifest-loaded headless app loader in minified releases so background notification sync no longer crashes the app

## [6.9.0]

- feat(widget): add a home-screen agenda widget that lists today's items (overdue first) and completes them with a tap on their circle, without opening the app; rows deep-link into the agenda and the app keeps placed widgets in sync after every change

## [6.8.0]

- feat(wear): add an OpenAI-powered watch assistant
- feat(widget): let the phone quick-capture widget shrink to 2x1 — it collapses to mic + send when narrow, since capture always happens in a popup
- fix(release): tolerate apksigner certificate output when verifying signed APKs

## [6.7.0]

- feat(fdroid): publish signed phone APK releases through a self-hosted F-Droid repository on GitHub Pages
- perf(android): reduce the arm64 phone APK from 45.7 MB to 19.4 MB with R8, resource shrinking, optimized ProGuard defaults, and compressed native libraries
- fix(release): require a private Android signing key and keep each F-Droid upgrade history on a single APK signer

## [6.6.0]

- feat(wear): add an agenda tile that shows the top of today's agenda and completes items with a tap, plus a full-screen scrollable agenda (with habits) reachable from the tile and the watch home

## [6.5.0]

- feat(wear): redesign the watch app around a single capture surface — mic button, input pill, queued-sync chip and next actions now share one shape language and theme
- feat(wear): capture by voice instantly — the tile and the app's mic button launch the recognizer immediately and submit (or queue) the result without extra taps
- feat(widget): add a mic button to the phone quick-capture widget that starts voice capture directly, and restyle the widget and capture dialog to match the app's MD3 theme

## [6.4.0]

- feat(wear): add a swipe-accessible Quick Capture Tile that launches voice capture
- fix(views): retry transient custom-view failures and provide explicit retry controls

## [6.3.4]

- fix(auth): store server passwords under SecureStore-compatible keys — the old colon-prefixed keys threw on Android, leaving the saved-server list empty (per-server settings could never save) and, in 6.3.3, logging users out at startup and misreporting login as a connection failure
- fix(android): remove the stale hermesc path override so release builds work with RN 0.86's Hermes V1 compiler

## [6.3.3]

- fix(auth): repair the active-server link on startup so per-server settings (default capture template, watch custom view) persist again for sessions missing a saved-server entry or carrying a stale active server id

## [6.3.2]

- fix(settings): make dropdown selections apply reliably after their menus close

## [6.3.1]

- fix(android): upgrade React Native Paper to include the upstream Android menu selection fixes
- chore: migrate to Expo SDK 57 and React Native 0.86
- chore: refresh JavaScript, Android widget, Nix, and org-agenda-api dependencies

## [6.3.0]

- feat(wear): select a per-server custom view in Android settings and display its live server-backed items below the watch capture controls
- fix(wear): replace watch-local recent capture history with authoritative custom-view results that include items created from any client

## [6.2.0]

- feat(capture): show detailed pending captures in the mobile Capture screen with manual retry
- feat(wear): show pending and recently created captures below the Wear OS capture controls

## [6.1.0]

- style(wear): redesigned Wear OS capture UI with rounded pill buttons, visual hierarchy, and ripple feedback

## [6.0.1]

- fix: agenda falls back to the single-day endpoint when the server rejects multi-day requests (servers without org-window-habit-mode could not load the agenda at all)
- style: full-color state pills on agenda rows, compact tinted priority badges, and bold error-colored overdue dates

## [6.0.0]

- refactor!: replace the hand-rolled server-state layer with TanStack Query (per-server query caches, offline persistence, targeted invalidation)
- fix(android)!: store widget and Wear credentials in EncryptedSharedPreferences with transparent migration, excluded from device backups
- feat(android): sign releases with a real upload keystore, derive versionName/versionCode from package.json, and ship the Wear OS APK with releases
- feat: surface server-provided API error messages instead of generic failures
- fix: repair the notifications endpoint fallback, tolerate transient 401s instead of logging out, fix the home-screen widget configuration screen, add native capture timeouts
- fix(theme): replace hardcoded light-mode colors with theme tokens so dark mode renders correctly
- refactor: decompose the agenda screen and todo editing into focused components, share one todo form and cross-platform date picker, memoize all context providers
- test: time-relative e2e fixtures, an integration CI job against the real backend, nightly e2e runs
- chore: purge ~38MB of unused images and stray files from the repo and its history

## [5.22.0]

- feat: add Wear OS quick capture with phone-synced configuration
- fix: keep the quick capture bar visible above the mobile keyboard without layout jumps

## [5.21.0]

- feat: render cached agenda offline-first and keep data on refresh failure
- feat: add a durable offline capture outbox with per-server draft persistence
- fix: drop permanently-rejected widget captures, add fetch timeouts, and bound the pending queue
- fix: bound login with a fetch-scoped timeout
- refactor: export ApiError/isRetryableStatus and stop auto-retrying non-idempotent captures

## [5.20.6]

- fix: update production org-agenda-api endpoint references

## [5.20.5]

- fix: normalize bare server hostnames to HTTPS before connecting
- fix: keep server URL input cursor stable while editing

## [5.19.4]

- fix: habits view can show false "not enabled" or empty list during startup

## [5.19.3]

- fix: restore Android build with React Native 0.81 host wiring

## [5.19.2]

- fix: show habits completed on the selected date in agenda view

## [5.18.0]

- feat: configurable Multi-day view (replaces fixed Week view)
- feat: add Range Length setting (2-14 days) for multi-day view
- feat: add Days Before Today setting for multi-day view start offset
- feat: "Go to Today" resets to configured default range
- feat: show habits on future dates in week view using prospective scheduling
- feat: display habits as compact items in schedule view (matching regular items)
- feat: move untimed entries to appear after timeline in schedule view
- feat: use multi-day API endpoint for single-day view to get prospective habit data
- fix: habits not showing on future dates in day view
- fix: incorrect habit completion status check on future dates
- fix: week view using wrong completion check for habit opacity

## [5.17.0]

- feat: replace view mode toggle button with dropdown menu
- feat: implement category grouping with collapsible headers in agenda
- feat: add Group by Category toggle to settings
- feat: add Category Colors section to colors settings
- feat: add automatic category color assignment
- fix: use habit-specific completion logic in week view filtering

## [5.14.1]

- fix: center window bars properly in habit graph

## [5.14.0]

- feat: improved habit window visualization with completion stats
- feat: show relative notification info with colored timestamps
- fix: combine state changes with other updates in single request

## [5.13.0]

- fix: scheduled/deadline time not saved from edit view on web
- fix: quick schedule no longer asks for unnecessary confirmation
- fix: quick schedule respects global time setting

## [5.10.3]

- style: apply code style improvements
- refactor: reorder imports in entry point and test files

## [5.10.2]

- fix: force data refresh after switching servers
- fix: remove redundant dimming from state selection modal

## [5.10.1]

- fix: show full git commit hash in server version display

## [5.10.0]

- feat: add client-side completion timestamp option
- fix: habit date picker not working on web platform
- fix: bundle JavaScript in CI before building debug APK

## [5.4.0]

- feat: add inline save button next to title input

## [5.3.0]

- feat: show next required indicator on habit graph cells

## [5.2.0]

- feat: add calendar icon to next required date indicator

## [5.1.0]

- feat: add tags editor to edit todo view

## [5.0.1]

- feat: separate past and future dates in habit graph into rows
- feat: group habits at bottom of agenda list view
- fix: use array instead of Fragment in Dialog.Actions

## [5.0.0]

- feat: add customizable habit graph colors (Settings > Colors)
- feat: make habit graph cells tappable to complete on specific dates
- feat: add automatic retry for API requests on server/network errors
- refactor: replace tap-anywhere navigation with edit button in HabitItem
- refactor: replace API singleton with React Context pattern
- refactor: add theme module and ActionButton component
- style: add purple background to habit graph container
- fix: use outlined mode for CaptureBar input to fix asymmetric rounding
- fix: apply explicit border radius to ActionButton for squircle look
- fix: date picker in habit view not working
- fix: handle missing version info gracefully in settings
- fix: handle T separator in datetime values for date picker

## [4.0.0]

- refactor: improve quick action buttons in date picker
- ci: add E2E testing workflow with Detox

## [3.6.2]

- refactor: remove expo-speech-recognition

## [3.6.1]

- refactor: consolidate duplicate utility functions into shared modules

## [3.6.0]

- refactor: unify timestamp structure with date/time/repeater object

## [3.5.1]

- fix: handle snake_case git_commit in version response

## [3.5.0]

- feat: add voice input to capture screen title field
- feat: add voice input to CaptureBar
- feat: add VoiceMicButton component
- feat: add useVoiceInput hook for speech recognition
- feat: add static app shortcut for capture
- feat: add capture button after template input fields

## [3.4.0]

- feat: add state change at different date and habit quick complete

## [3.3.10]

- feat: add setting to hide habits in agenda view by default

## [3.3.9]

- feat: move CaptureBar to top of screen below header
- feat: consolidate metadata API calls for faster app startup
- feat: save default capture template per server
- feat: add KeyboardAwareContainer for cross-platform keyboard handling
- fix: move ColorPaletteProvider outside PaperProvider for Portal access
- fix: increase splash screen logo size from 200 to 280
- fix: position QuickCapture dialog at top of screen
- fix: regenerate splash screen logo with purple color
- fix: update adaptive icon with properly sized purple logo

## [3.3.4]

- feat: use effectiveCategory for category filtering
- feat: save default capture template per server
- fix: use category field from API for category filter
- fix: improve category filter to match org-mode categories

## [3.3.3]

- feat: center header logo and bump to v3.3.0
- feat: add mova logo to app header
- fix: update colorPrimary to purple
- fix: use colorful icon for Android adaptive icon

## [3.2.1]

- fix: update login logo and fix prettier formatting

## [3.2.0]

- feat: update app icons and colors with new mova logo
- feat: make template name clickable in capture bar
- feat: show notification reason and event time in scheduled view

## [3.1.4]

- fix: remove broken quickcapturewidget_preview.png

## [3.1.3]

- fix: update Android icons and change background to light gray

## [3.1.2]

- fix: resolve prettier formatting issues

## [3.1.1]

- fix: show completed items at their time in schedule view

## [3.1.0]

- feat: make login logo expand to fill available space
- feat: group all completed items at end of schedule view

## [3.0.0]

- feat: update app icon and bump to v3.0.0
- feat: group untimed items by completion status in schedule view
- fix: remove border radius from quick capture text input
- fix: resolve prettier formatting and update tests for API changes
- fix: resolve eslint warnings

## [2.2.0]

- feat: add toggleable day schedule view to agenda
- feat: add reusable StatePill component with consistent todo state colors
- feat: add color utility functions
- fix: make schedule view items more compact with horizontal layout
- fix: improve day schedule view layout and functionality
- fix: rename title to new_title in TodoUpdates
- fix: use consistent priorities between edit and capture screens

## [2.1.11]

- feat: add per-field time toggle and logbook viewer

## [2.1.9]

- fix: clean up API payloads and add stricter tests

## [2.1.8]

- feat: add editable properties drawer to todo edit screen
- fix: correct TypeScript types in ScheduledNotificationsModal

## [2.1.7]

- fix: prevent double keyboard space adjustment on Android

## [2.1.6]

- fix: add olpath to todo operations and debug logging for delete

## [2.1.5]

- feat: allow editing todo titles from the edit screen

## [2.1.3]

- fix: use undefined behavior for KeyboardAvoidingView on Android

## [2.1.2]

- feat: add Habits tab to navigation
- feat: add dedicated Habits screen with stats
- feat: display habit graph in TodoItem for window-habits
- feat: add HabitGraph component for rendering habit consistency graphs
- feat: add habits toggle to filter modal
- feat: add showHabits filter to hide/show habits in agenda
- feat: add HabitConfigContext for habit colors and settings
- feat: add color interpolation utilities for habit graphs
- feat: add getHabitConfig and getHabitStatus API methods
- feat: add habit TypeScript types
- fix: restore ScrollView flex style for form fields visibility
- fix: keep text fields visible when keyboard appears

## [2.0.1]

- docs: add habits frontend integration design

## [2.0.0]

- feat: add todo edit page
- feat: update swipe actions - remove Body/Remind, add Delete
- feat: add repeater support for recurring tasks
- feat: add repeater pickers to capture view
- feat: add quick schedule time toggle and single swipeable constraint
- feat: add Google Assistant App Action for task creation
- refactor: remove unused openBodyEditor and openSwipeable functions
- refactor: extract DateFieldWithQuickActions to shared component
- fix: improve settings screen navigation
- fix: improve time toggle for scheduling across all quick actions
- fix: always show repeater pickers in capture view

## [1.5.0]

- feat: add comprehensive filtering support across all views
- feat: use getMetadata() in TemplatesContext
- feat: add getMetadata() API method
- feat: show Capture tab in bottom navigation
- feat: add FAB to add new servers from Manage Servers screen
- feat: add Manage Servers screen
- feat: add password display and manage servers link to settings
- feat: add saved servers list and password toggle to login screen
- feat: add PasswordInput component with show/hide toggle
- feat: add multi-server methods to AuthContext
- feat: add SavedServer types and storage utilities
- refactor: create TemplatesContext for global template state
- refactor: improve TodoItem layout - move tags to same row as scheduled/deadline
- fix: add fallback to individual endpoints when /metadata unavailable
- fix: template dropdown not loading and clean up verbose logging
- fix: use absolute path for servers navigation
- fix: don't auto-lock server URL on localhost
- fix: fetch priorities from server instead of hardcoding A-C
- fix: show full git commit hash in settings
- fix: resolve prettier formatting issues for CI

## [1.4.2]

- feat: auto-refresh views after mutations
- fix: add MutationContext mock to component tests
- fix: register notifications screen in settings layout
- fix: ensure only one todo shows action buttons at a time
- fix: URL suggestion selection and normalize URLs consistently
- fix: add createTodo API method and fix invalid field name test
- feat: add Today/Tomorrow buttons and time toggle to capture screen
- feat: display org-agenda-files in settings

## [1.4.1]

- fix: another null prompts filter in capture.tsx

## [1.4.0]

- feat: add scheduled notifications management and custom reminders
- fix: lint and prettier fixes
- fix: prevent keyboard from covering quick capture dialog

## [1.3.2]

- feat: display app version on login screen

## [1.3.1]

- fix: handle null prompts array from API to prevent crash
- fix: skip Android widget registration on web platform

## [1.2.0]

- Initial public release with capture templates support

## [0.1.0]

- Initial development release

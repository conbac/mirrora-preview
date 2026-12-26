# MIRRORA — Phase 5 Stress & Resilience Checklist

This phase combines automated regression guards with real-device testing. A green CI run does **not** replace the manual device tests below.

## Automated gates
- [ ] JavaScript inline-script syntax check passes.
- [ ] Existing voice, UI, question-routing, AI evidence, and online-client regression suites pass.
- [ ] Stress-resilience guards pass: startup single-flight, camera-track cleanup, microphone abort, speech cancellation, hidden-tab pause/resume, detector throttling, and bounded question input.

## Android real-device matrix
- [ ] 30-minute continuous session with camera open; watch for heat, frame-rate collapse, frozen preview, and unexpected reload.
- [ ] 10 consecutive readings in one session; no duplicate output, stuck spinner, memory-related crash, or return to the beginning unexpectedly.
- [ ] Low-memory / low-end Android: repeat camera start, face tracking, one reading, speech, and retry.
- [ ] Background and foreground: switch apps / lock screen, return, confirm camera and face tracking recover or show a clear retry state; no duplicate animation or detection loop.
- [ ] Network interruption: disconnect network during startup and during an online-assisted reading; app remains responsive and reports fallback/error clearly.
- [ ] Camera permission revoked while running, then restored; no permanent black screen or camera track leak.
- [ ] Microphone denied, then allowed; text question and camera reading remain usable.
- [ ] VI and EN: switch languages repeatedly during idle, listening, and speech; no stale-language playback or stuck microphone state.
- [ ] Toggle sound, spotlight, and geometry repeatedly; no UI lockup or runaway animation.
- [ ] Leave face out of frame and return repeatedly; detection resumes without restarting a completed or paused reading from the beginning.

## Desktop / browser matrix
- [ ] Current Chrome: 30-minute session and 10 consecutive readings.
- [ ] Hide/show tab repeatedly; no duplicate requestAnimationFrame or face-processing loop.
- [ ] Deny camera/microphone and test retry; no uncaught blocking error.
- [ ] Simulate offline/online transitions; the app remains navigable and communicates unavailable network features.
- [ ] Check browser console for repeated unhandled errors and steadily growing warning volume.

## Pass criteria
- No crash, frozen UI, unreleased camera stream, duplicate active recognition, stuck speech, or unrecoverable state.
- No duplicate camera stream after repeated start/retry actions.
- No stuck speech playback after repeated speak, cancel, locale-switch, and retry actions.
- A recoverable failure always gives the user a clear next action.
- Existing face tracking, question routing, reading quality, VI/EN, and voice behavior do not regress.
- Record device model, Android version, browser version, test duration, and any observed issue before marking a test complete.

## Out of scope
- This phase does not change the official website, publish a production build, or create a new APK.
- The splash-screen character artwork remains a separate pending visual task.

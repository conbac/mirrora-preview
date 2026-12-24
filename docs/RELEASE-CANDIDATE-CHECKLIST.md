# MIRRORA 1.0 — Release Candidate 1 Checklist

## Baseline
- Android source: `conbac/guong-than`, branch `release/mirrora-1.0-rc1`, based on commit `c32b2ae0cfaea64238146d41d11aa84c1fedcfdb`.
- Web source: `conbac/mirrora-preview`, branch `release/mirrora-1.0-rc1`, based on commit `864cca88ecfbe09287d43d036b160f3241241868`.
- The shared question-routing and reading flow has been parity-checked. Platform-specific camera, microphone, speech, and UI adapters remain separate by design.
- This is a release-candidate baseline, not a public release. Do not merge into `main` or publish to Google Play without explicit approval.

## Automated gates
- [x] Android QA and routing regression workflow passed on the baseline.
- [x] Android debug APK build and artifact upload passed on the baseline.
- [x] Web bilingual content and routing validation passed on the baseline.
- [x] Web GitHub Pages deployment completed for the synchronized main baseline.
- [ ] Re-run automated checks on any subsequent RC changes.

## Manual acceptance — Android
- [ ] Install the RC APK on a real Android device; confirm clean install and launch.
- [ ] Camera permission, preview, face landmarks, tracking, and recovery after face leaves/re-enters frame.
- [ ] Microphone permission and voice input in Vietnamese and English.
- [ ] Spoken response in Vietnamese and English; verify voice availability and no stuck playback.
- [ ] Switch VI/EN during normal use; confirm labels, prompts, questions, and reading content stay in the selected language.
- [ ] Complete several readings in one session; confirm no crash, freeze, or unwanted restart.
- [ ] Confirm mirror/splash presentation, controls, scrolling, and screen layout on the target phone.

## Manual acceptance — Web
- [ ] Open the preview in current Android Chrome and desktop Chrome.
- [ ] Camera and microphone permissions; confirm preview and voice input.
- [ ] Confirm face tracking and recovery after face leaves/re-enters frame.
- [ ] Confirm VI/EN switching and browser speech behavior.
- [ ] Complete several readings; confirm no console-visible blocking error or stuck UI.

## Privacy and store-readiness gates
- [ ] Publish and review a privacy policy that accurately describes camera, microphone, speech processing, data retention, and third-party services.
- [ ] Verify Android manifest permissions and Google Play Data safety declarations match actual behavior.
- [ ] Finalize app icon, screenshots, short/long descriptions, support contact, and store listing assets.
- [ ] Define Freemium limits, paid features, pricing, and restore-purchase behavior before enabling payments.
- [ ] Complete Google Play internal testing and policy review before production rollout.

## Release decision
RC1 is accepted only after all applicable manual and privacy gates are checked and the owner explicitly approves release. Any regression in camera, microphone, speech, language switching, face recovery, or reading flow blocks release.

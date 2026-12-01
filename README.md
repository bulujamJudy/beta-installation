# BETA · Installation

Run `node server.js` from this folder. Open [Front](http://localhost:8081/front) and [Projection](http://localhost:8081/backend) in separate windows in the same browser profile. Move each window to its respective extended display and fullscreen it individually. Keep the front window focused for physical Space and keyboard input. If 8081 is occupied, run `AI_DOCTOR_PORT=8083 node server.js` and use that port in both addresses.

Tap anywhere on the front screen to begin, or press Enter. Escape returns to Scene 0. The projection stays active between visitors. All displayed file names are fictional. Signature strokes are temporary and the email panel counts keystrokes without keeping the characters.

Open `/front?dev` instead of the normal front URL for operator controls. Run a single front window per installation. The projector reports its connection to the front periodically. Camera wake is optional and only available in browsers with native on-device FaceDetector. Select a camera exposed to the OS (such as a compatible phone webcam) and enable it from operator controls. No video is recorded.

## Audio

The front window owns audio playback. Add the artist's recordings under `assets/audio/` using the paths in `beta-config.js`. Silence substitutes for missing assets. Retiming the final narration requires updating `humanCues` and `humanCut` in that file to match the supplied recording. Beta uses an installed local English voice where available and shows timed text when a local voice is unavailable. Preview locally available voices and tune their levels via the operator panel.

### Disclaimer recordings

Place MP3 files in `assets/audio/disclaimers/` with these exact names:

- `disclaimer_01_intro.mp3` — Scene 1 introduction disclaimer
- `disclaimer_03_consent.mp3` — Scene 3 consent disclaimer
- `disclaimer_06_trial.mp3` — Scene 6 free-trial disclaimer

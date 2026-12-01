# BETA · Installation

[Open the live interaction](https://bulujamjudy.github.io/beta-installation/). Choose **2-in-1** to see both screens together, or **2 Split Windows** for a separate projection window.

Run `node server.js` from this folder and open the [screen mode chooser](http://localhost:8081/). **2 Split Windows** opens the projection in a separate window and loads Scene 0 in the current window. Move each window to its display and fullscreen it independently. **2-in-1** places both screens side by side at 16:9 with black space around them. Click the front screen to direct physical Space and keyboard input there. To keep using port 8083, run `AI_DOCTOR_PORT=8083 node server.js` and open `http://localhost:8083/`. The direct `/front` and `/backend` routes also remain available.

Tap anywhere on the front screen to begin, or press Enter. Escape returns to Scene 0. The projection stays active between visitors. All displayed file names are fictional. Signature strokes are temporary and the email panel counts keystrokes without keeping the characters.

Open `/front?dev` instead of the normal front URL for operator controls. Run a single front window per installation. The projector reports its connection to the front periodically. Camera wake is optional and only available in browsers with native on-device FaceDetector. Select a camera exposed to the OS (such as a compatible phone webcam) and enable it from operator controls. No video is recorded.

## Audio

The front window owns audio playback. Add the artist's recordings under `assets/audio/` using the paths in `beta-config.js`. Silence substitutes for missing assets. Retiming the final narration requires updating `humanCues` and `humanCut` in that file to match the supplied recording. Beta uses an installed local English voice where available and shows timed text when a local voice is unavailable. Preview locally available voices and tune their levels via the operator panel.

### Disclaimer recordings

Place MP3 files in `assets/audio/disclaimers/` with these exact names:

- `disclaimer_01_intro.mp3` — Scene 1 introduction disclaimer
- `disclaimer_03_consent.mp3` — Scene 3 consent disclaimer
- `disclaimer_06_trial.mp3` — Scene 6 free-trial disclaimer

## Static hosting

Run `node scripts/build-pages.js` to build the standalone site into `dist/`. The launcher is `index.html` and the screens are `front.html` and `backend.html`. Serve them from the same origin so the screens can synchronize. The hosted version publishes this output from the `gh-pages` branch.

# Supercuts

A personal phone video editor for split-screen and reaction videos, built as an installable web app (PWA). Everything stays on the phone: videos, projects and settings are kept in the browser's own storage.

## Phase one

- Home dashboard with Projects, Videos, Audio and Tools, and the app footer
- New project with a layout picker: side by side, top and bottom, or a reaction box
- Split editor with a live preview: drag the divider or the reaction box, swap places, set the size
- Record reaction with the front camera while the main video plays
- Upload videos, photos and music from the phone
- Layered timeline: move and trim the main video, reaction, music and voice over
- Export in Facebook sizes (9:16, 4:5, 1:1, 16:9) at 720p or 1080p. Uses Mediabunny (WebCodecs) to make the file faster than real time, with a real-time MediaRecorder fallback
- Extract audio from a video as M4A, MP3 or WAV and save it to the phone
- Settings, including dark, light or match-phone theme and text size

Phase two: AI voice assistant, auto captions, background cutout, text and stickers, looks, voice clean-up and the cover maker. These show as "Soon" in the app.

Best on Chrome for Android.

## Work on it

```
npm install
npm run dev
npm test
npm run build
```

`npm run build` puts the finished app in `dist/`. The GitHub Actions workflow in `.github/workflows/pages.yml` tests, builds and publishes `dist/` to GitHub Pages on each push to `main`.

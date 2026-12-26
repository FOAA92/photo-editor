# Flow Photo Editor

Mark up pictures and screenshots: bent arrows, numbers, callouts, magnifier, spotlight, real hiding, crop, backgrounds, plus tools that remove a background, remove an object or copy the words in a picture. Everything runs on your device. Pictures are never uploaded.

## Get it

| Version | How |
|---|---|
| Web app | Open https://foaa92.github.io/photo-editor/ in Chrome or Edge. **Install as an app** gives it its own window and "Open with". |
| Phone | Open the web app address on the phone. Android: Chrome menu, **Add to Home screen**, **Install**. Then Flow Photo Editor shows up when you share a picture. iPhone: Safari, Share, **Add to Home Screen**; pictures come in through Choose a picture. |
| Single file | [Flow-Photo-Editor_v1.1.1.html](https://foaa92.github.io/photo-editor/download/Flow-Photo-Editor_v1.1.1.html). Double-click it. Nothing to install. |
| Windows, installed | [Setup](https://foaa92.github.io/photo-editor/download/Flow-Photo-Editor_Setup_v1.1.1.exe). Adds a screenshot key and an icon by the clock. |
| Windows, portable | [Portable zip](https://foaa92.github.io/photo-editor/download/Flow-Photo-Editor_Portable_v1.1.1.zip). Unzip, run PhotoEditor.exe. Settings stay in its own folder. |

Windows may say "Windows protected your PC", because the app is not signed with a paid certificate. **More info**, then **Run anyway**.

## How it is built

One editor in `src/`, packaged four ways.

| Path | What |
|---|---|
| `src/1_core.js` | the picture, undo, drawing every mark |
| `src/2_stage.js` | zoom, handles, mouse, pen and touch |
| `src/3_ui.js` | tools, choices, dialogs, settings |
| `src/4_io.js` | open, drop, paste, save, project files, recent pictures |
| `src/5_smart.js` | background, object and word tools |
| `src/6_guide.js` | the interactive guide, keys, start |
| `src/app.html`, `src/sw.js` | page and offline support |
| `windows/` | the Windows shell (C#, WebView2) and the installer script |
| `build.py`, `package.sh` | make the packages |
| `tests/` | checks that click through the app in Chrome |

Build: `./package.sh <Dark-Prism-Ultra folder>`. Needs Python with Pillow, .NET 10, NSIS and zip. The look comes from the Dark Prism Ultra design system. The built web app lives on the `gh-pages` branch, with the two model files.

To release: change `VERSION`, run `package.sh`, run the tests, copy `out/web/` to `gh-pages`, and put the files from `dist/` in its `download/` folder.

Used with thanks: see [THIRD-PARTY.txt](THIRD-PARTY.txt).

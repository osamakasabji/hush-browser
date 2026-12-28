# Hush 4

Called Wren until version 3.5. The source files keep that name. On its first start, Hush moves the data from the old folder (`src/WrenMove.sys.mjs`).

A small, private browser for Windows, macOS and Linux on Gecko, the engine of Firefox. The engine is Mozilla's official release build. The interface, settings, name, icon and installer are this project's. It looks and works like version 2, which was built on Electron.

- `src/wren/`: window (`wren.js`, `wren.css`), drop-down panels (`overlay.*`), settings, bookmarks, history and passwords (`page.*`), start page
- `src/WrenCore.sys.mjs`: data, settings, downloads, passwords and the move from Hush 2
- `src/WrenTranslate.sys.mjs`: translating a selection with Google, Microsoft or DeepL and your own key (off until you set one)
- `src/WrenKeys.sys.mjs`: Alt+Tab between tabs on Windows
- `src/actors/`: the word under the pointer (for Translate)
- `src/wren.pref.js`: default settings
- `build.py`, `jar.py`, `winexe.py`, `winres.js`: put it on top of an unpacked official build
- `linux.py` and `linux/`: Linux names, icons, menu entry, install and uninstall scripts
- `mac.py`: Mac app identity, icon and local signing. Needs `rcodesign` (set RCODESIGN to its path)
- `build.py <unpacked official build> <out> <win|lin|mac>`: for Mac the output is `Hush.app`; zip it with `zip -ry`
- `windows.sh <unpacked Windows build> <Hush-Setup.exe>`: builds the installer. Needs `pip install lief`, `npm install resedit`, rsvg-convert, ImageMagick and NSIS
- `test/run.py <built folder>`: drives the real program and checks it. Needs Xvfb and xdotool

Updates: `.github/workflows/hush.yml` looks for a new Firefox release every day. It downloads the official build, checks Mozilla's signature (`engine.py`), builds Hush for the three systems, tests all of them (`test/run.py`, `test/smoke.py`), and publishes a release only if everything passes. Hush finds that release, checks the download and installs it when it closes (`src/WrenUpdate.sys.mjs`). If a new engine breaks something, an issue is opened here and nothing is published.

The start page and new tabs are empty.

By itself Hush contacts the filter list servers of uBlock Origin and GitHub (new versions of Hush) and Mozilla (certificate and block lists, language files, updates of uBlock Origin and of the video codec). Unless you pick a service in Settings, translation happens on this computer; the language files are downloaded from Mozilla the first time a language is used.

Hush is not made or endorsed by Mozilla. Gecko and Hush's code: MPL-2.0. uBlock Origin: GPL-3.0. Source for Gecko: https://github.com/mozilla-firefox/firefox

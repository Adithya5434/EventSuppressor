# Event Suppressor

A Chrome MV3 extension that suppresses page-level detection of tab switching, focus loss, clipboard actions, context menu, keydown, and fullscreen changes — with a per-event toggle popup.

## Screenshot
 
![Event Suppressor popup](screenshot.png)
 

## How it works

A page-world script spoofs visibility/focus state and intercepts the relevant events before site code can see them. A background service worker (`background.js`) and content script (`bridge.js`) manage **per-site** settings in `chrome.storage.local` (keyed by hostname) along with optional **This tab only** temporary overrides in `chrome.storage.session` that are cleared when the tab closes. The popup lets you switch scope and flip each event category on or off.

## Toggle groups

| Toggle key     | Real event types covered                                                                 |
|----------------|--------------------------------------------------------------------------------------------|
| `visibility`   | `visibilitychange`, `webkitvisibilitychange` (also drives spoofed `hidden`/`visibilityState`) |
| `blur`         | `blur` (also drives spoofed `hasFocus()`)                                                  |
| `focus`        | `focus`                                                                                     |
| `copy`         | `copy`                                                                                      |
| `paste`        | `paste`                                                                                     |
| `cut`          | `cut`                                                                                       |
| `keydown`      | `keydown`                                                                                   |
| `contextmenu`  | `contextmenu`                                                                               |
| `fullscreen`   | `fullscreenchange`, `webkitfullscreenchange`, `mozfullscreenchange`, `MSFullscreenChange`   |

## Keyboard shortcuts

| Shortcut      | Action                                                            |
|---------------|-------------------------------------------------------------------|
| `Alt+Shift+1` | Toggle all suppressions on/off                                    |
| `Alt+Shift+2` | Toggle `visibility`, `blur`, and `focus` suppressions             |
| `Alt+Shift+3` | Toggle `copy`, `paste`, `cut`, `keydown`, and `contextmenu` suppressions |

Shortcuts respect the active tab's scope (**This site** or **This tab only**). You can customize bindings at `chrome://extensions/shortcuts`.

## Installation

1. Clone/download this repo.
2. Go to `chrome://extensions`, enable **Developer mode**.
3. Click **Load unpacked** and select the extension folder (containing `manifest.json`).
4. Pin the extension and use the popup to toggle individual suppressions per your needs.

## TODO

- [x] Per-tab/per-site toggle instead of one global state across `<all_urls>`.
- [x] Keyboard shortcut to quickly toggle suppressions.

## Disclaimer

This suppresses legitimate anti-cheat/proctoring signals on some sites. Use responsibly and in accordance with the terms of service of any site you use it on.
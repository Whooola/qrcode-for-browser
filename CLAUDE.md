# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project overview

A Tampermonkey/Greasemonkey userscript providing QR code generation and scanning on any webpage. No build step.

## Files

- **qrcode-for-browser.user.js** — the userscript (metadata block + IIFE with all logic, styles, DOM handling)
- **scanner-helper.html** — standalone HTTPS-hosted QR scanner page. Used as a popup fallback when the userscript runs on HTTP pages (where `getUserMedia` is blocked). Communicates scan results back to the userscript via `postMessage({type:'qrcb-scan-result', text})`
- **README.md** — Chinese installation/usage docs

## Development

No build step. Edit `qrcode-for-browser.user.js` directly. To test:

1. Open the file in a browser with Tampermonkey installed — it will prompt to install/update
2. Navigate to any HTTPS page, deselect text, double-press Ctrl to test scanner
3. For scanner on HTTP pages: deploy `scanner-helper.html` to an HTTPS host and set `SCANNER_HELPER_URL`

## Architecture

The script is a single IIFE. Key pieces:

- **Modal state**: unified `activeBackdrop` + `activeCleanup` pattern. `closeActiveModal()` handles all modal types. `activeCleanup` is a callback that releases resources (e.g. stops camera tracks, cancels rAF) when a modal closes.
- **Context menu**: intercepts `contextmenu` on selected text, renders custom `qrcb-menu` with "copy" and "generate QR" items
- **QR generation**: `showQRModal(text)` — uses `qrcode-generator` (`@require` from jsDelivr), capped at 2000 chars
- **Scanner (inline)**: `showScanner()` — uses `getUserMedia` + `jsQR`. rAF loop captures video frames to canvas, calls `jsQR(imageData)`. On success, calls `onScanSuccess(text)` which swaps scanner UI for result view in-place
- **Scanner (popup fallback)**: when `getUserMedia` fails on HTTP and `SCANNER_HELPER_URL` is set, `openScannerPopup()` opens `scanner-helper.html` in a new window. Results arrive via `window.postMessage`
- **Scan result**: `showScanResultModal(text)` — standalone modal with decoded text, copy button, auto-linked URLs. Also used inline by `onScanSuccess`
- **Double-Ctrl**: tracks time between Control key presses (500ms threshold). `!e.repeat` prevents held-key spam. Non-Control keys reset the timer

## Double-Ctrl state machine

```
double Ctrl
  ├─ activeBackdrop exists → closeActiveModal() (handles both QR modal + scanner)
  ├─ text selected        → showQRModal(text)
  └─ no selection         → showScanner()
```

## Tampermonkey conventions

- `@match *://*/*` — all URLs
- `@grant GM_addStyle` — required for sandbox
- `@require` — loads `qrcode-generator` and `jsQR` from jsDelivr CDN, cached locally by TM
- `@run-at document-end` — DOM ready guarantee

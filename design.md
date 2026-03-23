# Design: URL Markdown Copy — Chrome Extension

## Goal

Copy the current page's title and URL as a Markdown link `[title](url)` with one click or keyboard shortcut.

## Reference

- [md-link-copy by Perzik_anz](https://zenn.dev/perzikanz/articles/6c957281fad547)

---

## Architecture

```
url-markdown-copy/
├── manifest.json      # Extension config (Manifest V3)
├── popup.html         # Popup UI (button)
├── popup.js           # Copy logic
└── icons/
    ├── icon16.png
    ├── icon48.png
    └── icon128.png
```

- **No Service Worker** — no background processing needed
- **No Content Script** — no DOM manipulation needed
- **Popup only** — `chrome.tabs.query()` gets title/URL from popup context

## Technology Decisions

| Decision | Choice | Reason |
|---|---|---|
| Manifest version | V3 | V2 is deprecated |
| Permission | `activeTab` only | Minimum privilege; no `tabs` or `clipboardWrite` needed |
| Clipboard API | `navigator.clipboard.writeText()` | Modern async API, works in popup context |
| Background script | None | No events to listen for |
| Keyboard shortcut | `commands` in manifest | Quick access without clicking icon |
| Build tools | None | 3 files, no bundling needed |

## manifest.json

```json
{
  "manifest_version": 3,
  "name": "URL Markdown Copy",
  "version": "1.0",
  "description": "Copy the current page title and URL as a Markdown link.",
  "permissions": ["activeTab"],
  "action": {
    "default_popup": "popup.html",
    "default_icon": {
      "16": "icons/icon16.png",
      "48": "icons/icon48.png",
      "128": "icons/icon128.png"
    }
  },
  "icons": {
    "16": "icons/icon16.png",
    "48": "icons/icon48.png",
    "128": "icons/icon128.png"
  },
  "commands": {
    "_execute_action": {
      "suggested_key": {
        "default": "Ctrl+Shift+L",
        "mac": "Command+Shift+L"
      },
      "description": "Copy as Markdown link"
    }
  }
}
```

## popup.html

- Single button: "Copy as Markdown"
- Minimal styling, 300px width
- No inline scripts (CSP compliance)

## popup.js — Logic

```
1. User clicks button (or keyboard shortcut opens popup)
2. chrome.tabs.query({ active: true, currentWindow: true }) → get tab
3. Build markdown: `[${tab.title}](${tab.url})`
4. navigator.clipboard.writeText(markdown)
5. Show feedback: button text → "Copied!" (1.5s) → reset
6. On error: button text → "Failed"
```

### Edge Cases

- **Tab not found**: Show error message in button
- **Title contains `[]` or `()`**: Escape brackets in title (`[` → `\[`, `]` → `\]`)
- **URL contains `()`**: Encode parentheses (`(` → `%28`, `)` → `%29`)
- **chrome:// or edge:// pages**: `activeTab` may not work — show "Cannot copy from this page"

## UX Flow

```
[User clicks extension icon or Ctrl+Shift+L]
        │
        ▼
┌──────────────────────┐
│  📋 Copy as Markdown │  ← button
└──────────────────────┘
        │ click
        ▼
┌──────────────────────┐
│  ✅ Copied!          │  ← feedback (1.5s)
└──────────────────────┘
        │ auto-reset
        ▼
┌──────────────────────┐
│  📋 Copy as Markdown │  ← ready again
└──────────────────────┘
```

## Build Steps (Recursive Refinement)

### Step 1: E2E Mock — Hardcoded copy works

Create all files at once with minimal content. No icons needed yet.

- `manifest.json` — minimum fields, no icons, no commands
- `popup.html` — single button, link to popup.js
- `popup.js` — button click copies hardcoded `[Test](http://example.com)` to clipboard

Load in Chrome (`chrome://extensions` → Developer mode → Load unpacked).

**Done when:** Click extension icon → click button → paste in editor → `[Test](http://example.com)` appears.

### Step 2: Real tab data — Replace hardcoded string

Replace the hardcoded string in popup.js with `chrome.tabs.query()` to get the real title and URL.

**Done when:** Click button on any page → paste → `[Actual Page Title](https://actual-url.com)` appears.

### Step 3: Edge case handling

Add escaping logic to popup.js:
- Title: `[` → `\[`, `]` → `\]`
- URL: `(` → `%28`, `)` → `%29`
- Tab not found: show error in button text

**Done when:** Copy from a page with `[]` in title or `()` in URL → paste → valid Markdown link.

### Step 4: UX feedback

Add button state feedback:
- Success: button text → "Copied!" → auto-reset after 1.5s
- Error: button text → "Failed"

**Done when:** Click button → text changes to "Copied!" → reverts after 1.5s.

### Step 5: Polish

- Add icons (16, 48, 128px) and update manifest.json
- Add keyboard shortcut (`commands` in manifest)
- Adjust popup styling

**Done when:** Icon shows in toolbar, `Cmd+Shift+L` opens popup, styling looks clean.

### Verification Checklist

| Test case | Expected result |
|---|---|
| Click button on a normal page | `[Page Title](https://example.com)` copied |
| Page with `[]` in title | Brackets escaped in title |
| Page with `()` in URL | Parentheses encoded in URL |
| `Cmd+Shift+L` (Mac) | Popup opens |
| `chrome://extensions` page | Graceful error message |
| Click button twice quickly | Both clicks work correctly |
| Paste in Markdown editor | Renders as a clickable link |

---

## Out of Scope (YAGNI)

- Multiple format options (plain text, HTML, etc.)
- Options page / settings
- Context menu integration
- Badge / notification
- Chrome Web Store publishing

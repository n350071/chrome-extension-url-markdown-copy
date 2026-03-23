# Chrome Extension Developer Guide (Manifest V3)

> Reference: [Chrome for Developers - Extensions](https://developer.chrome.com/docs/extensions)

## 1. Overview

- 2026年現在、Manifest V3 のみサポート（V2は完全に非推奨）
- リモートコードの実行は禁止（パッケージ内のJSのみ実行可能）
- Service Worker ベースのバックグラウンド処理（永続的なbackground pageは廃止）

---

## 2. Extension のアーキテクチャ

```
┌─────────────────────────────────────────────────┐
│  manifest.json  (設定の中心)                       │
├─────────────────────────────────────────────────┤
│                                                 │
│  ┌──────────────┐   message    ┌─────────────┐  │
│  │ Service Worker│◄───passing──►│Content Script│  │
│  │ (background.js)│            │ (content.js) │  │
│  └──────┬───────┘              └──────┬──────┘  │
│         │                             │         │
│    chrome.*API              DOM操作(Webページ)    │
│         │                                       │
│  ┌──────┴───────┐                               │
│  │  Popup UI    │                               │
│  │ (popup.html) │                               │
│  └──────────────┘                               │
└─────────────────────────────────────────────────┘
```

### 各コンポーネントの役割

| コンポーネント | 役割 | DOM操作 | chrome.* API |
|---|---|---|---|
| **Service Worker** | イベント駆動のバックグラウンド処理 | 不可 | 全API利用可 |
| **Content Script** | Webページ内で動作、DOM読み書き | 可能 | 限定的 |
| **Popup** | ツールバーアイコンクリックで表示されるUI | 自身のDOM | 全API利用可 |
| **Options Page** | 拡張機能の設定画面 | 自身のDOM | 全API利用可 |

---

## 3. manifest.json

### 必須フィールド

```json
{
  "manifest_version": 3,
  "name": "Extension Name",
  "version": "1.0.0"
}
```

### 実用的なフル構成例

```json
{
  "manifest_version": 3,
  "name": "My Extension",
  "version": "1.0.0",
  "description": "A brief description (max 132 chars)",
  "icons": {
    "16": "icons/icon16.png",
    "48": "icons/icon48.png",
    "128": "icons/icon128.png"
  },
  "action": {
    "default_popup": "popup.html",
    "default_icon": "icons/icon48.png",
    "default_title": "Click me!"
  },
  "background": {
    "service_worker": "background.js",
    "type": "module"
  },
  "content_scripts": [
    {
      "matches": ["https://*/*"],
      "js": ["content.js"],
      "css": ["styles.css"],
      "run_at": "document_idle"
    }
  ],
  "permissions": ["storage", "activeTab"],
  "host_permissions": ["https://api.example.com/*"],
  "commands": {
    "_execute_action": {
      "suggested_key": { "default": "Ctrl+Shift+Y" },
      "description": "Open popup"
    }
  }
}
```

### manifest.json 全フィールド一覧

**必須:**
- `manifest_version` - 必ず `3`
- `name` - 拡張機能名（最大75文字）
- `version` - バージョン番号

**推奨:**
- `description` - 説明（最大132文字）
- `icons` - アイコン（16, 48, 128px）

**機能:**
- `action` - ツールバーアイコンの外観と動作
- `background` - Service Worker ファイルの指定
- `content_scripts` - Webページに注入するJS/CSS
- `commands` - キーボードショートカット
- `permissions` - 使用するAPI権限
- `host_permissions` - アクセスするホスト
- `optional_permissions` - 実行時に要求する権限
- `optional_host_permissions` - 実行時に要求するホスト権限
- `options_page` / `options_ui` - 設定ページ
- `web_accessible_resources` - Webページからアクセス可能なファイル
- `declarative_net_request` - ネットワークリクエスト制御ルール
- `devtools_page` - DevToolsパネル
- `omnibox` - アドレスバーキーワード
- `side_panel` - サイドパネルHTML
- `externally_connectable` - 外部接続設定
- `content_security_policy` - CSP設定
- `storage` - マネージドストレージのスキーマ
- `tts_engine` - テキスト読み上げエンジン
- `default_locale` - デフォルト言語
- `minimum_chrome_version` - 最低Chrome バージョン
- `incognito` - シークレットモードでの動作
- `key` - 開発用の拡張機能ID
- `update_url` - 自動更新URL
- `short_name` - 短い名前（最大12文字）
- `version_name` - 人間向けバージョン表記

---

## 4. Service Worker (Background)

> Ref: [Service Worker Basics](https://developer.chrome.com/docs/extensions/develop/concepts/service-workers/basics)

### 特徴
- イベント駆動（アイドル時は約30秒で終了）
- 永続的な状態は `chrome.storage` に保存する必要がある
- DOM にアクセスできない
- ES Modules 使用可（`"type": "module"` を指定）
- `importScripts()` も利用可能
- 動的 `import()` は不可

### 基本パターン

```javascript
// background.js

// インストール時の初期化
chrome.runtime.onInstalled.addListener(() => {
  console.log('Extension installed');
  chrome.storage.local.set({ initialized: true });
});

// タブ更新の監視
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.status === 'complete') {
    console.log('Tab loaded:', tab.url);
  }
});

// メッセージ受信
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'getData') {
    sendResponse({ data: 'Response from background' });
  }
  return true; // 非同期 sendResponse を使う場合は必須
});
```

---

## 5. Content Scripts

> Ref: [Content Scripts](https://developer.chrome.com/docs/extensions/develop/concepts/content-scripts)

### 特徴
- Webページの DOM を読み書きできる
- Isolated World（ページのJSとは分離された環境）で動作
- 利用可能なchrome API は限定的: `runtime.sendMessage()`, `runtime.connect()`, `storage`, `i18n` など

### 注入方法

**1. 静的宣言（manifest.json）**
```json
{
  "content_scripts": [{
    "matches": ["https://github.com/*"],
    "js": ["content.js"],
    "run_at": "document_idle"
  }]
}
```

**2. 動的登録（chrome.scripting API）**
```javascript
chrome.scripting.registerContentScripts([{
  id: "my-script",
  matches: ["https://example.com/*"],
  js: ["content.js"]
}]);
```

**3. プログラム的注入**
```javascript
chrome.scripting.executeScript({
  target: { tabId: tab.id },
  files: ['content.js']
});
```

### run_at オプション
- `"document_idle"` - （デフォルト・推奨）DOMComplete後、window.onload前後
- `"document_start"` - CSS適用直後、DOM構築前
- `"document_end"` - DOM完成後、画像等の読み込み前

### Match Pattern 構文
```
<scheme>://<host>/<path>
```
例:
- `"https://*/*"` - 全HTTPSサイト
- `"https://www.google.com/*"` - Google のみ
- `"*://*/path/*"` - 特定パス
- `"<all_urls>"` - 全URL（避けるべき）

---

## 6. Popup UI

```html
<!-- popup.html -->
<!DOCTYPE html>
<html>
<head>
  <style>
    body { width: 300px; padding: 10px; }
  </style>
</head>
<body>
  <h1>My Extension</h1>
  <button id="actionBtn">Do Something</button>
  <script src="popup.js"></script>
</body>
</html>
```

```javascript
// popup.js
document.getElementById('actionBtn').addEventListener('click', async () => {
  const [tab] = await chrome.tabs.query({
    active: true,
    currentWindow: true
  });

  chrome.tabs.sendMessage(tab.id, {
    action: 'performAction'
  }, (response) => {
    console.log('Response:', response);
  });
});
```

**注意:** popup.html 内にインラインスクリプトは書けない（CSPで禁止）。必ず外部JSファイルを使う。

---

## 7. Message Passing（コンポーネント間通信）

### One-time Messages

**Content Script → Service Worker:**
```javascript
// content.js
chrome.runtime.sendMessage(
  { action: 'hello', data: 'some data' },
  (response) => { console.log('Response:', response); }
);

// background.js
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'hello') {
    sendResponse({ result: 'ok' });
  }
  return true; // 非同期の場合必須
});
```

**Service Worker → Content Script:**
```javascript
// background.js
chrome.tabs.sendMessage(tabId, { action: 'update' }, (response) => {
  console.log(response);
});
```

**Popup → Service Worker:**
```javascript
// popup.js
chrome.runtime.sendMessage({ request: 'getData' }, (response) => {
  console.log('Data:', response.data);
});
```

### Long-lived Connections (Port)

```javascript
// content.js
const port = chrome.runtime.connect({ name: 'my-channel' });
port.postMessage({ type: 'init' });
port.onMessage.addListener((msg) => console.log(msg));

// background.js
chrome.runtime.onConnect.addListener((port) => {
  port.onMessage.addListener((msg) => {
    port.postMessage({ response: 'ack' });
  });
});
```

---

## 8. 主要 Chrome Extension API

> Ref: [API Reference](https://developer.chrome.com/docs/extensions/reference/api)
> Chrome 146以降、`browser` namespace も利用可能（クロスブラウザ互換）

### よく使うAPI

| API | 権限 | 用途 |
|---|---|---|
| `chrome.tabs` | `tabs` | タブの操作・情報取得 |
| `chrome.storage` | `storage` | データの永続化 |
| `chrome.scripting` | `scripting` | スクリプトの動的注入 |
| `chrome.action` | - | ツールバーアイコン操作 |
| `chrome.runtime` | - | メッセージ通信、ライフサイクル |
| `chrome.contextMenus` | `contextMenus` | 右クリックメニュー |
| `chrome.notifications` | `notifications` | 通知表示 |
| `chrome.alarms` | `alarms` | タイマー・定期処理 |
| `chrome.cookies` | `cookies` | Cookie操作 |
| `chrome.history` | `history` | 閲覧履歴 |
| `chrome.bookmarks` | `bookmarks` | ブックマーク操作 |
| `chrome.identity` | `identity` | OAuth認証 |
| `chrome.webNavigation` | `webNavigation` | ナビゲーションイベント |
| `chrome.declarativeNetRequest` | `declarativeNetRequest` | ネットワークリクエスト制御 |
| `chrome.sidePanel` | `sidePanel` | サイドパネル表示 |
| `chrome.commands` | - | キーボードショートカット |
| `chrome.clipboard` | `clipboardRead`/`clipboardWrite` | クリップボード操作 |

---

## 9. Permissions

### 主要な権限一覧

```json
{
  "permissions": [
    "activeTab",           // 現在のタブへの一時アクセス（推奨）
    "tabs",                // タブ情報へのアクセス
    "storage",             // chrome.storage API
    "scripting",           // chrome.scripting API
    "contextMenus",        // 右クリックメニュー
    "notifications",       // 通知
    "alarms",              // アラーム
    "cookies",             // Cookie
    "history",             // 閲覧履歴
    "bookmarks",           // ブックマーク
    "clipboardRead",       // クリップボード読み取り
    "clipboardWrite",      // クリップボード書き込み
    "webNavigation",       // ナビゲーション
    "declarativeNetRequest" // ネットワーク制御
  ]
}
```

### ベストプラクティス
- **最小権限の原則**: 必要な権限のみ宣言
- `activeTab` を優先（ユーザーが能動的に操作した時だけアクセス）
- 可能なら `optional_permissions` で実行時に要求
- `"<all_urls>"` や広範な `host_permissions` は避ける

---

## 10. 開発・デバッグ

### ローカルで読み込む
1. `chrome://extensions` を開く
2. 「デベロッパーモード」をON
3. 「パッケージ化されていない拡張機能を読み込む」でフォルダを選択

### デバッグ
- **Service Worker**: `chrome://extensions` → 拡張機能の「Service Worker」リンクをクリック → DevTools
- **Content Script**: 対象ページで DevTools → Sources → Content Scripts
- **Popup**: ポップアップを右クリック → 検証

### ファイル構成例

```
my-extension/
├── manifest.json
├── background.js       (Service Worker)
├── content.js          (Content Script)
├── popup.html          (Popup UI)
├── popup.js
├── popup.css
├── options.html        (Options Page, optional)
├── options.js
├── styles.css          (Content Script CSS, optional)
└── icons/
    ├── icon16.png
    ├── icon48.png
    └── icon128.png
```

---

## 11. Chrome Web Store への公開

1. **アセット準備**: 128x128アイコン、スクリーンショット（440x280 or 920x680）、プライバシーポリシー
2. **パッケージ**: manifest.json をルートにしたZIPファイル作成
3. **登録**: [Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole) で $5 の一回払い
4. **アップロード**: ZIPをアップロード、ストア情報を入力
5. **審査**: 通常2〜5営業日（新規アカウントは7〜14日）

---

## Sources

- [Manifest V3 Overview](https://developer.chrome.com/docs/extensions/develop/migrate/what-is-mv3)
- [Manifest File Format](https://developer.chrome.com/docs/extensions/reference/manifest)
- [Content Scripts](https://developer.chrome.com/docs/extensions/develop/concepts/content-scripts)
- [Service Worker Basics](https://developer.chrome.com/docs/extensions/develop/concepts/service-workers/basics)
- [API Reference](https://developer.chrome.com/docs/extensions/reference/api)
- [Declare Permissions](https://developer.chrome.com/docs/extensions/develop/concepts/declare-permissions)
- [Building Chrome Extensions in 2026 - DEV Community](https://dev.to/ryu0705/building-chrome-extensions-in-2026-a-practical-guide-with-manifest-v3-12h2)
- [Developer's Guide to Manifest V3 - DEV Community](https://dev.to/javediqbal8381/understanding-chrome-extensions-a-developers-guide-to-manifest-v3-233l)

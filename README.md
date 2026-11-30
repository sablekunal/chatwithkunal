# 🤖 Chat with Kunal (ChatGPT-Style Real-Time Messaging)

A real-time direct messaging application built with a modern **ChatGPT / Claude interface** powered by **GetStream.io WebSocket Realtime Chat**.

🌐 **Live on GitHub Pages**: [https://sablekunal.github.io/chatwithkunal/](https://sablekunal.github.io/chatwithkunal/)

---

## ⚡ What Changed & New Features

- 🎨 **ChatGPT-Grade UI / UX**:
  - Dark sleek interface (`#212121` and `#171717`) identical to modern ChatGPT / Claude.
  - **Left Collapsible Sidebar**: "New chat" button, searchable recent conversations, auto-named sessions, session rename & delete actions.
  - **ChatGPT Message Stream**: Clean user messages, Kunal responses with formatted Markdown, code highlights, and 1-click text copy.
  - **Floating Input Pill**: Auto-resizing textarea, paperclip button with image attachment preview, circular send button.
  - **Welcome Hero Cards**: 4 quick-prompt starter cards for instant conversation launch.

- 📷 **Image & File Attachments**:
  - Visitors and Kunal can attach images directly to chats.
  - High-resolution modal lightbox viewer with download and zoom on click.

- 📡 **Powered by GetStream.io Real-Time API**:
  - Real-time WebSocket sync with zero server required (client-side WebCrypto token generation).
  - All visitor messages route **directly and exclusively to Kunal**.

- 👑 **Kunal's Multi-User Developer Mode**:
  - Click the **Developer** button (or shield icon) and enter passkey `kunal2026`.
  - Kunal's sidebar switches to **Multi-User Visitor Inboxes**:
    - See all visitors who sent messages.
    - Live unread badges.
    - Switch seamlessly between multiple visitors and reply to each in real time!

---

## 🚀 Running Locally

```bash
# Install dependencies
npm install

# Start Vite dev server
npm run dev
```

Open [http://localhost:5173/chatwithkunal/](http://localhost:5173/chatwithkunal/).

---

## 🔐 Credentials & Config

- **GetStream App**: `chatwithkunal`
- **Stream API Key**: `588xjrnez89c`
- **Developer Access Passkey**: `kunal2026` (entered via the Developer button in the top bar or sidebar)

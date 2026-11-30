# 💬 Chat with Kunal

A modern, real-time 1-on-1 private messaging platform inspired by Chatix. Visitors connect directly with Kunal via unique conversation codes. Includes a protected Admin Panel for Kunal, real-time message synchronization with Supabase, sound alerts, and full Progressive Web App (PWA) support with 1-click **"Install as an App"** on Android, iOS, and Desktop.

---

## ✨ Features

- 🔑 **Code-Based Entrance**: Visitors enter with their existing code (e.g., `KUNAL-8F32` or any custom text/number) or click **"Don't have a code? Create one"** to generate one with celebratory confetti and 1-click copy.
- 🔒 **Direct 1-on-1 with Admin (Kunal)**: No public rooms or peer-to-peer noise; every conversation thread connects straight to Kunal.
- ⚡ **Supabase Real-Time**: Instant message delivery and sync via Supabase PostgreSQL and Realtime Broadcast channels.
- 🛡️ **Offline & Multi-Tab Preview Mode**: Works out of the box even before connecting Supabase credentials using an automatic multi-tab `BroadcastChannel` local engine.
- 👑 **Protected Admin Panel**: Kunal logs in with his secret ID and Passkey (`kunal` / `kunal2026`) to view all visitor threads, live unread counters, send instant replies, and use quick canned responses.
- 🔔 **Audio Notifications & Alerts**: Synthesized sound effects (Web Audio API) for incoming visitor messages, outgoing sends, and admin notifications without external asset failures.
- 📲 **Install as an App (PWA)**:
  - Full PWA manifest & Service Worker.
  - Native 1-click install banner on Android (Chrome, Brave, Edge) and desktop.
  - Step-by-step guidance for iOS Safari ("Add to Home Screen").
- ☁️ **1-Click Online Deployment**: Ready for **Render.com** (with included `render.yaml`), **Vercel** (`vercel.json`), or **Netlify** (`netlify.toml`).

---

## 🚀 Quick Start (Local Development)

### 1. Install dependencies
```bash
npm install
```

### 2. Start local development server
```bash
npm run dev
```
Open [http://localhost:5173](http://localhost:5173) in your browser.

> **Tip**: You can open two browser windows side by side:
> - Window 1: Visitor joining with a code (e.g. `KUNAL-DEMO`)
> - Window 2: Kunal's Admin Panel (`http://localhost:5173?admin=true`)
> They will sync and chat in real-time!

---

## 🗄️ Setting Up Cloud Supabase Database

1. Go to [https://supabase.com](https://supabase.com) and create a free project.
2. Open the **SQL Editor** in your Supabase dashboard.
3. Open [`supabase/schema.sql`](./supabase/schema.sql) in this repository, copy its entire contents, paste it into the Supabase SQL editor, and click **Run**.
4. In Supabase, go to **Project Settings** -> **API**:
   - Copy **Project URL**
   - Copy **anon public Key**
5. Add them to your `.env` file (or Render environment variables):
```env
VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key-here
VITE_ADMIN_ID=kunal
VITE_ADMIN_SECRET_KEY=kunal2026
```

---

## 🌐 Deploying Online to Render.com

1. Push this project to GitHub.
2. Sign in to [Render.com](https://render.com).
3. Click **New +** -> **Static Site**.
4. Connect your GitHub repository.
5. Set:
   - **Build Command**: `npm install && npm run build`
   - **Publish Directory**: `dist`
6. Under **Environment Variables**, add:
   - `VITE_SUPABASE_URL` = `https://your-project.supabase.co`
   - `VITE_SUPABASE_ANON_KEY` = `your-anon-key`
   - `VITE_ADMIN_ID` = `kunal`
   - `VITE_ADMIN_SECRET_KEY` = `your-secret-password`
7. Under **Redirects/Rewrites**:
   - Source: `/*`
   - Destination: `/index.html`
   - Action: `Rewrite`
8. Click **Create Static Site**. Your site will be live with free SSL and global CDN!

---

## 🔑 Admin Access Details

- **Direct URL**: `https://your-app-domain.com?admin=true` (or click "Admin Portal" at the footer of the landing page).
- **Default Admin ID**: `kunal`
- **Default Secret Key**: `kunal2026`
*(You can customize both in `.env` or Render environment settings)*

---

## 📱 How Users "Install as an App"

1. On **Android** (Google Chrome / Brave / Edge):
   - Visitors will see the **"Install App"** button at the top right, or can tap the browser menu (⋮) -> **"Add to Home screen"** / **"Install app"**.
2. On **iOS** (Apple Safari):
   - Tap the **Share** button at the bottom -> tap **"Add to Home Screen"**.
3. On **Desktop** (Chrome / Edge / Windows / Mac):
   - Click the **Install (⊕)** icon in the browser address bar.

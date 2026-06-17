# Avi — B2B Monthly Stats Dashboard · Setup Guide

This is your own copy of RoofIgnite's **B2B Monthly Stats** board. It reads your
**B2B Sales Tracker** (the Google Sheet you already fill in) and your **Facebook
ad spend**, and breaks everything down month → week → day with the same
red/yellow/green KPI coloring Oscar's team uses.

You only have to do **two** things to light it up:

1. Get it running (2 minutes).
2. Connect your Facebook ad account (one token + one account ID).

Everything about your sheet is already wired up — the dashboard is pointed at
your tracker out of the box.

---

## 1. Get it running locally (2 minutes)

You need [Node.js](https://nodejs.org) installed (any version 18 or newer). Then,
in a terminal:

```bash
cd avi-b2b-dashboard
npm install
npm start
```

Open **http://localhost:3000** in your browser. You'll already see your funnel
metrics (leads, qualified %, confirmed sets, closes, etc.) for May and June —
the only thing missing is the ad-spend / cost columns, because Facebook isn't
connected yet. The badge at the top will say **"Meta not connected — funnel
only."** Let's fix that.

---

## 2. Connect Facebook (your ad spend)

The dashboard needs two things from Facebook:

- **`META_ACCESS_TOKEN`** — a key that lets it read your ad numbers.
- **`META_AD_ACCOUNT_ID`** — which ad account to read (looks like `act_1234567890`).

### 2a. Get your Ad Account ID (30 seconds)

1. Go to **[Meta Ads Manager](https://adsmanager.facebook.com)**.
2. Top-left, click the account dropdown. Next to your account name you'll see a
   number like **`Account: 1234567890`**.
3. Your ID is that number with **`act_`** in front → **`act_1234567890`**.

(Or: [Business Settings](https://business.facebook.com/settings) → **Accounts →
Ad Accounts** → the number under your account name.)

### 2b. Get your Access Token

There are two ways. **Use Option B** — it gives a token that never expires, so
you set it once and forget it. Option A is fine only if you just want to test
right now.

#### Option A — Quick test token (expires in ~1 hour)

1. Go to **[Graph API Explorer](https://developers.facebook.com/tools/explorer/)**.
2. If asked, create an app (pick type **"Business"** — name it anything, e.g.
   "Avi Dashboard"). This is free and takes a minute.
3. In the Explorer, on the right, click **"Add a Permission"** and check
   **`ads_read`**.
4. Click **"Generate Access Token"** and approve.
5. Copy the long string in the **Access Token** box. That's your token (good for
   about an hour — fine for a first test, then switch to Option B).

#### Option B — Permanent token (recommended, never expires)

1. Go to **[Business Settings](https://business.facebook.com/settings)**.
2. Left sidebar → **Users → System Users** → **Add**. Name it "Dashboard",
   role **Admin**, and create it.
3. Still on that system user, click **Add Assets → Ad Accounts**, pick your ad
   account, and turn on **"View Performance"** (full control is fine too). Save.
4. Click **"Generate New Token"**.
   - **App:** pick the app you made (or create one — type "Business").
   - **Token expiration:** **Never**.
   - **Permissions:** check **`ads_read`** (and `business_management` if shown).
   - Generate, then **copy the token immediately** — Facebook only shows it once.

> You're the owner/admin of your own ad account, so you can read your own ad
> data with this token right away — no Facebook "app review" needed.

### 2c. Put them in the dashboard

In the `avi-b2b-dashboard` folder, copy the example env file and open the copy:

```bash
cp .env.example .env
```

Open `.env` in any text editor and fill in the two lines:

```
META_ACCESS_TOKEN=paste-your-token-here
META_AD_ACCOUNT_ID=act_1234567890
```

Save it. Then restart the dashboard (`Ctrl+C` in the terminal, then `npm start`
again).

### 2d. Check it worked

Visit **http://localhost:3000/api/meta-debug**. You should see something like:

```json
{ "ok": true, "name": "Your Ad Account", "currency": "USD" }
```

If `ok` is `true`, you're connected — refresh the dashboard and the **Ad Spend,
ROAS, CAC, CPL, CPM** and all the cost columns will fill in. If it shows an
error, double-check you copied the whole token and that the account ID starts
with `act_`.

---

## 3. IMPORTANT — fill in the "Closer" column

This dashboard uses RoofIgnite's exact funnel logic. In that logic, an
appointment only counts as a **Show** (and feeds Show Rate, Call-to-Close,
CPShow, etc.) when a **Closer is assigned to the row**.

Right now your tracker has **Sales Status** = Show/Noshow filled in, but the
**Closer** column is blank — so all your show-rate and close-rate metrics read
0. The fix is just data entry: **put the closer's name in the "Closer" column**
for every appointment that got a sales call (even if that closer is just you).
Once that column is filled, the entire bottom half of the funnel lights up.

(Leads, qualified %, calls requested, confirmed sets, and closes do **not**
need the Closer column — those already work.)

---

## 4. Make it yours — your GitHub + your Render (the real website)

This project is yours to own end to end: your GitHub repo, your Render account,
your Facebook credentials. Nothing depends on Oscar's accounts. Here's the full
handoff, ~10 minutes.

### 4a. Put it on your own GitHub

The folder is already a git repo with one commit, so you just point it at a repo
you create:

1. On [github.com](https://github.com), create a new **empty** repo (no README),
   e.g. `avi-b2b-dashboard`. Keep it **Private** — that's fine, Render can still
   read it.
2. In a terminal inside this folder, run (swap in your username):

   ```bash
   git remote add origin https://github.com/<your-username>/avi-b2b-dashboard.git
   git branch -M main
   git push -u origin main
   ```

Your `.env` (with your token) is git-ignored, so it never gets uploaded. Good.

### 4b. Deploy it free on Render (same host RoofIgnite uses)

1. Sign up at [render.com](https://render.com) and connect your GitHub.
2. **New → Web Service** → pick your `avi-b2b-dashboard` repo.
3. Settings: **Build Command** `npm install`, **Start Command** `npm start`.
   (Free instance type is fine.)
4. Under **Environment**, add the same variables from your `.env`:
   `META_ACCESS_TOKEN` and `META_AD_ACCOUNT_ID`. Render sets `PORT` for you.
5. **Create Web Service.** In ~2 minutes you get a live URL like
   `https://avi-b2b-dashboard.onrender.com`.

From now on, every time you `git push`, Render auto-redeploys. You own the whole
pipeline.

> Note: Render's free tier sleeps after inactivity, so the first load after a
> while takes ~30 seconds to wake up. Upgrading the instance (or hitting it on a
> schedule) keeps it warm — not needed to start.

---

## 5. Hand it to your Claude

This repo has a `CLAUDE.md` file that explains the whole system to an AI
assistant. If you ever want to change something — add a metric, tweak the KPI
targets, point it at a different sheet — just open this folder in Claude Code (or
paste `CLAUDE.md` into a chat) and tell it what you want. It will understand the
layout immediately.

To change your KPI targets (the green/yellow/red thresholds), edit
`thresholds.json` — every number is labeled, and the file explains how the
coloring works.

---

## Quick reference

| What | Where |
|---|---|
| Run it | `npm install` then `npm start`, open `localhost:3000` |
| Your secrets | `.env` (copy from `.env.example`) |
| Check Facebook connection | `localhost:3000/api/meta-debug` |
| KPI color targets | `thresholds.json` |
| Your sheet / tab / columns | already configured in `config.js` |
| Ask your AI for help | open this folder, point it at `CLAUDE.md` |

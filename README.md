# The Wire · Dost& Co

A Wire-style dashboard and a phone-friendly "＋ Add" app on top of the **Dost& Co CRM** Airtable base.

- **Pulse:** north-star (business booked this quarter vs target), live work, margin, receivables, pipeline, payouts, W/M/Q flow tiles, pending follow-ups by person, and a "needs info" list
- **Pipeline:** stage funnel, open leads with follow-up dates, source table and win rate
- **Projects:** live projects, requests that haven't started, and delivered or parked work
- **Timelines:** a Gantt of projects and freelancer assignments, with a list of what's due in the next 3 weeks
- **Money:** contract, invoiced and received amounts, receivables ageing, freelancer payouts and project P&L
- **Bench:** freelancers and vendors by availability and skill, with what each one is working on
- **＋ Add:** new lead, new resource, new project, project request, and update a project (status, health, dates, next step, blockers). Text boxes have a 🎙 Speak button for dictation in Chrome on Android and desktop, and in Safari.

## How it works

```
phone / laptop ──► index.html (static) ──► /api/data  ─┐
                                       └─► /api/add   ─┴─► Airtable REST API (token stays on the server)
```

The Airtable token lives only in the server's environment variables. Your team sees a passcode screen once per device.

If `/api` can't be reached (for example on the Claude preview link), the page falls back to `snapshot.js`, a copy of the base from 6 Dec 2026. A "demo data" label appears in the header, and anything you add in demo mode is not saved.

## Deploy (about 10 minutes, free)

1. **Airtable token:** go to airtable.com/create/tokens → *Create token*.
   - Scopes: `data.records:read` and `data.records:write`
   - Access: only the **Dost& Co CRM** base
   - Create it while logged in as gaurav@dostandco.in, because that account owns the base.
2. **GitHub:** create an empty private repo, for example `dostandco-wire`, and push this folder:
   ```bash
   git init && git add . && git commit -m "The Wire"
   git branch -M main
   git remote add origin https://github.com/<you>/dostandco-wire.git
   git push -u origin main
   ```
3. **Vercel:** go to vercel.com → *Add New → Project* → import the repo. The framework preset is **Other**, and there's no build command.
   Under *Environment Variables*, add:
   - `AIRTABLE_TOKEN` is the token from step 1
   - `AIRTABLE_BASE_ID` is `appqIDspj2zqzYwYI`
   - `TEAM_PASSCODE` is whatever your team will type once
   Then click **Deploy**.
4. **On phones:** open the Vercel URL → enter the passcode → pick "You are…" in the ＋ Add sheet → *Share → Add to Home Screen*. It then opens full-screen like an app.

Every `git push` redeploys the app automatically. You can also point a domain such as `wire.dostandco.in` at it from Vercel → *Domains*.

## Tuning

At the top of the `<script>` in `index.html`:

```js
const CFG = { quarterTarget: 1500000, monthlyCashTarget: 500000, marginTarget: 0.5 };
```

## What writes where

| Form | Table | Defaults it sets |
|---|---|---|
| New lead | Leads | Stage = New, Date Received = today, Lead Name = Company – service |
| New resource | Resources | Resource Status = Trial |
| New project | Projects (+ Clients if new) | Health = On track |
| Project request | Projects (+ Clients if new) | Status = Proposal; Engagement Type from "Kind" |
| Update a project | Projects (+ Status Log if status changed) | only changed fields are sent |

Every note or brief the app writes ends with "— Added via Wire by <name> on <date>", so you can see who entered what.

Only whitelisted fields can be written (see `api/add.js`). The API uses `typecast`, so select values are matched by name. If you add a new select option in a form, Airtable will create it.

## Files

- `index.html`: the whole front end (no build step)
- `snapshot.js`: demo data fallback
- `api/_airtable.js`, `api/data.js` and `api/add.js`: serverless functions
- `manifest.webmanifest` and `icon.svg`: add-to-home-screen support

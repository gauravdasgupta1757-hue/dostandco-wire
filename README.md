# The Wire · Dost& Co

The Dost& Co dashboard and a phone-friendly "add anything" app, running on top of the **Dost& Co CRM** Airtable base. It's live at https://dostandco-wire.vercel.app.

## What's in it

- **Pulse**: the quarter's north-star figure (work booked against target), headline figures, W/M/Q trends, follow-ups by person, and a list of records with missing info.
- **Leads**: each lead card has a progress bar and a purple **→ Next step** button that moves it one stage with one tap. It also logs the contact and sets a follow-up 3 days out. The **⋯** button opens the lead so you can jump to any stage, add a note, set a follow-up, mark it lost (with a reason) or mark it **won**. Marking a lead won creates the client and the project, all linked to the lead. A **Board** view shows every stage as a column.
- **Projects**, **Timelines**, **Money** and **Bench**, as before.
- **＋**: new lead, project request, new project, new resource, or update a project.
  - **Tap and say it all.** Speak naturally and the form fills itself: company, contact, phone, email, services, budget, dates and notes.
  - Every long text box also has its own 🎙 button.
  - **Budget toggle:** One-time (a tentative budget) or Retainer (amount per month × number of months).
  - Essentials come first. Everything else sits under "More details".

### How a lead moves

```
New → Contacted → Call booked → Call done → Brief in → Proposal WIP → Proposal sent → Negotiating → Won ─▶ client + project
                                                                                              ↘ Lost (with reason) / Nurture
```

Every stage change is written to the **Status Log** table with who changed it, when, and any note.

## Sign-in

People sign in with **Google**, or with **email + team password**. Only emails listed in the Airtable **Team** table (with Active ticked) can get in. To give someone access, add their email to their row in Team.

| Vercel environment variable | Required | What it does |
|---|---|---|
| `AIRTABLE_TOKEN` | yes | Airtable token with read/write record scopes on the Dost& Co CRM base |
| `TEAM_PASSCODE` | for email sign-in | The shared team password |
| `GOOGLE_CLIENT_ID` | for Google sign-in | An OAuth client ID (see below) |
| `ANTHROPIC_API_KEY` | for smart voice fill | Turns speech into form fields with Claude. Without it, a simpler on-phone parser fills what it can and puts the rest in the notes box. |
| `SESSION_SECRET` | optional | Any long random string used to sign login cookies. If it's not set, one is derived from the Airtable token. |
| `AIRTABLE_BASE_ID` | optional | Defaults to `appqIDspj2zqzYwYI` |

### Setting up Google sign-in (about 5 minutes)

1. Go to console.cloud.google.com → create a project, or pick an existing one → **APIs & Services → OAuth consent screen**. Choose External, enter the app name "Dost& Co Wire", then save.
2. Go to **Credentials → Create credentials → OAuth client ID → Web application**.
   - Authorised JavaScript origins: `https://dostandco-wire.vercel.app`
3. Copy the **Client ID** (it ends in `.apps.googleusercontent.com`). In Vercel, open **Settings → Environment Variables**, add `GOOGLE_CLIENT_ID`, then redeploy.

### Setting up voice AI

1. Create an API key at console.anthropic.com.
2. In Vercel, add it as `ANTHROPIC_API_KEY`, then redeploy.

Each voice fill costs a fraction of a rupee.

## Deploying

Pushing to `main` on GitHub makes Vercel redeploy automatically.

## Files

- `index.html`: the whole front end. Targets are in `CFG` at the top of the script.
- `snapshot.js`: demo data, used when there's no server (for example, the Claude preview link).
- `api/_airtable.js`: Airtable access and session cookies.
- `api/auth.js`: sign in, sign out, and "who am I".
- `api/data.js`: reads all the tables.
- `api/add.js`: creates and updates records, moves leads between stages, and converts won leads.
- `api/parse.js`: turns speech into form fields.
- `api/proposals.js`: reads the **Cost Proposals** table and saves status, sent date and notes.
- `tools/proposals.html`: the Cost proposals page, a repository of every proposal we send.

## Wire on Master Ops (Google Sheets)

The Wire's home (`index.html`) shows every tab of the **Dost& Co — Master Sheet** Google Sheet as a section. The structure lives in
`os/schema.json` (tabs, columns, dropdown lists), which the Master Ops builder generates.
`api/os.js` reads and writes the Sheet. `api/_gsheet.js` signs in to Google with a service account.

Until the two variables below are set, the Wire shows a read-only snapshot (`api/_data/seed.json`), which sits behind sign-in.

| Vercel env var | What |
|---|---|
| `MASTER_SHEET_ID` | The ID in the Sheet's URL: `docs.google.com/spreadsheets/d/<this>/edit` |
| `GOOGLE_SERVICE_ACCOUNT_JSON` | The whole JSON key file of a Google Cloud service account (raw or base64). Share the Sheet with its `client_email` as **Editor**. |
| `SESSION_SECRET` | Any long random string (keeps sign-ins valid across deploys) |
| `TEAM_EMAILS` | Optional comma list of extra emails allowed in, besides the Team tab |

Sign-in allows the four co-dost @dostandco.in emails (in `api/_gsheet.js`) plus anything in `TEAM_EMAILS`.

### Connecting through the Wire bridge (no Google Cloud needed)
Paste the "Wire bridge" Apps Script into the Master Sheet (Extensions → Apps Script) and deploy it as a web app: execute as the owner, access Anyone.
In Vercel, set `SHEET_BRIDGE_URL` to the `/exec` URL and `SHEET_BRIDGE_TOKEN` to the TOKEN in the script, then redeploy.
Every call must carry the token, so the URL alone can't read the Sheet. Never commit the token.

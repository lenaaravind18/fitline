# Fitwise — jobs ranked by fit

Upload a resume once and see live roles ranked by how well they fit, with the reasons:
**Skills 45% · Experience 25% · Role alignment 30%**, plus the skills each post asks for that your resume is missing.

LinkedIn-style layout (top nav, profile rail, feed, insights), styled with the KEBS B2B design system:
Figtree, KEBS orange, layered dark mode by default and a light mode.

## Costs nothing to run

There is no server, database or paid API.

| Part | How it works |
|---|---|
| Resume parsing | In the browser with pdf.js. The file is never uploaded. |
| Live jobs | Free public job-board APIs called straight from the browser: Greenhouse, Lever and Ashby careers boards for ~26 companies, plus Remotive and Arbeitnow. No keys. |
| Matching | In the browser: a skill dictionary (~170 skills, ~700 spellings), role families, seniority and years-of-experience extraction. |
| Saved data | Profile and tracker in `localStorage`; the job cache (about 6,500 roles) in IndexedDB, refreshed every 6 hours. |
| Hosting | Any free static host. It uses hash routes, so no rewrite rules are needed. |

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # static site in dist/
```

## On your phone

The same app is built for phones: LinkedIn-app layout (your photo and search on top; a bottom bar with
Home, My jobs, Resume, Alerts and Jobs, filled icons and a top line on the active tab), edge-to-edge feed cards, job details as a full-screen sheet with a sticky
Apply bar, stage tabs in the tracker, safe areas for notches, and 44 px touch targets.

**Install from the browser (free, iPhone and Android).** Once the site is online (below), open it on your phone:
- Android / Chrome: tap **Install** on the banner in the feed, or menu → *Install app*.
- iPhone / Safari: tap **Share → Add to Home Screen**.

It then opens full screen with its own icon and starts offline (service worker in `public/sw.js`).

**Android app (APK), built free on GitHub.** The `android/` folder is a Capacitor 7 project that
ships the app's files inside the APK, so it needs no hosting.
1. Push this folder to a GitHub repository.
2. Actions tab → *Android app* → *Run workflow* (it also runs on every push to `main`).
3. Open the repository's **Releases** page on your phone, download `Fitwise.apk`, and allow installing from your browser.

The workflow builds a debug-signed APK, which is fine for installing yourself. For the Play Store you
would add a signing key (see the KEBS app's workflow). With Android Studio installed you can also run
`npm run android:sync` then `npm run android:open`.

## Put it online for free

- **Vercel:** `npx vercel` from this folder (Framework: Vite, output `dist`).
- **Netlify:** drag the `dist/` folder onto app.netlify.com/drop.
- **GitHub Pages:** push the repo and publish `dist/` (`base: './'` is already set in `vite.config.ts`).

## Add more companies

Edit `BOARDS` in `src/lib/jobs.ts`. The slug is the last part of the company's careers URL:
`boards.greenhouse.io/<slug>`, `jobs.lever.co/<slug>` or `jobs.ashbyhq.com/<slug>`.

## Screens

| Route | What it is |
|---|---|
| `#/welcome` | Landing, resume drop (PDF / .txt / paste / sample), then review what was parsed |
| `#/` | Feed of matches with filters, skill gaps, companies hiring, live feed status |
| `#/jobs` | Split list + detail with the fit breakdown; search, fit, level, posted, remote filters |
| `#/tracker` | Kanban: Saved → Applied → Interview → Offer → Closed, with notes |
| `#/alerts` | Saved search: new roles at or above your minimum fit since your last visit |
| `#/profile` | Edit role, years, city, regions, minimum fit and skills |

## Code

```
src/lib/skills.ts    skill taxonomy, role families, seniority
src/lib/parse.ts     PDF → text → profile (name, roles, dates, years, skills, city)
src/lib/jobs.ts      job feeds, normalising, IndexedDB cache
src/lib/match.ts     fit score and reasons
src/lib/store.tsx    app state (React context)
src/components/      TopNav, JobCard, JobDetail, ProfileEditor, ui
src/pages/           Welcome, Home, Jobs, Tracker, Alerts, Profile
```

## Later, if it becomes a product

Resume parsing and matching would move to a server (an LLM for parsing, embeddings for matching),
accounts and email alerts would need a backend, and a paid tier (for example resume tailoring per job)
would need a payment provider. None of that is in this version.

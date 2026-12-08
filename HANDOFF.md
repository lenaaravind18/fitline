# Fitwise: handoff notes

Job-matching app (web + Android via Capacitor). Live at https://fitline-nu.vercel.app (Vercel project "fitline").
Stack: Vite, React 19, TypeScript, Tailwind 4, HashRouter, Fluent UI icons. Must stay free to run.

## Rules
- Never commit `.env.local`, `.vercel`, keystores (`*.jks`, `*.keystore`, `keystore.properties`).
- Resume stays on the device; only company and role words go to `/api/people`.
- Keep the `fitline.*` localStorage keys.
- Deploy: `npx vercel deploy --prod -y` (the folder is linked to the Vercel project through `.vercel/`; if that folder is missing, run `npx vercel link` and pick "fitline").
- Commit and deploy after each round of changes.

## Where things are
- `src/lib/jobs.ts`: job sources (Greenhouse, Lever, Ashby boards, Workday and IBM through `api/bigco.js`, Remotive, Arbeitnow).
- `src/lib/match.ts`: fit scoring. `src/lib/skills.ts`: skill catalogue (incl. AI Tools).
- `src/lib/city.ts`, `src/lib/experience.ts`: shared City and Experience filters (Home + Jobs + Scout).
- `src/lib/scout.ts` + `src/pages/Scout.tsx`: Scout, the chat job agent (KEBS "Ask Kais" style), Naukri-style apply in chat.
- `src/components/ApplySheet.tsx`: in-app apply window. `src/components/ApplyKit.tsx`: contacts, notes, tailored resume.
- `src/components/ParseLoader.tsx`: onboarding loaders with % and time left.
- `api/people.js` (Serper, LinkedIn profiles), `api/bigco.js` (Workday + IBM).

## Waiting on the user
- `SERPER_API_KEY` in Vercel (Settings > Environment Variables) for real LinkedIn contacts.
- Optional `GEMINI_API_KEY` (free, aistudio.google.com) so Scout can answer free-form questions.
- Optional Adzuna or Jooble key for TCS, Wipro, Virtusa, Deloitte, EY, KPMG.

## In progress (next steps)
1. Phone cards: `.m-flat` now insets cards 12px with 16px corners; the sticky filter row uses `.m-bar`. Done, needs a look on a real phone.
2. Restyle phone filters, tabs, chips and cards to match the user's KEBS workspace mobile app
   (reference: `C:\Users\LenaAravindS\Downloads\kebs-mobile-app`, see `styles.css`, `extra.css`, `js/ui.js`).
3. Full-screen side menu on phones, opened from the avatar in `PhoneHeader` (`src/components/TopNav.tsx`):
   profile header with cover, Matches/Saved/Applied, View profile, Change avatar and cover, Upload a new resume,
   Scout, My jobs, Alerts, dark mode, Start over. Slide-in classes `drawer-in` / `drawer-fade` are already in `src/index.css`.

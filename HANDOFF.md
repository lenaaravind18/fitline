# nxtrole: handoff notes

Job-matching app (web + Android via Capacitor). Live at https://fitline-nu.vercel.app (Vercel project "fitline").
Stack: Vite, React 19, TypeScript, Tailwind 4, HashRouter, Fluent UI icons. Must stay free to run.

## Rules
- The app is called **nxtrole** (always lowercase; renamed from Fitwise). Internal names stay as they were so installs keep updating: package ID, `fitline.*` storage keys, `FitwiseNative` bridge, signing alias `fitwise`.
- Never commit `.env.local`, `.vercel`, keystores (`*.jks`, `*.keystore`, `keystore.properties`).
- Resume stays on the device; only company and role words, plus the city from the profile (for nearest-first contacts), go to `/api/people`.
- Keep the `fitline.*` localStorage keys.
- Deploy: `npx vercel deploy --prod -y` (the folder is linked to the Vercel project through `.vercel/`; if that folder is missing, run `npx vercel link` and pick "fitline").
- Commit and deploy after each round of changes.
- Follow phone-app norms without being asked: tab bar only on top-level tabs (not Scout, Profile, job detail, sheets, or while typing); sub-screens get a back bar; sticky primary action at the bottom; safe-area insets; 44px tap targets; 16px inputs.
- Phone header: avatar (menu) + page title; search only on Jobs (icon opens the field). Scout and Profile have no app header, only their own back bar. Phone type scale (end of index.css): 12 caption, 13 meta, 14 secondary, 15 body, 17 title, 20/22 headings; text fields always 16px. Font: Apple system font (SF Pro) on Apple devices, Inter Variable elsewhere (self-hosted via @fontsource; numbers use tabular figures, Lato only for the printed resume). Keep source files UTF-8 (jobs.ts once had mis-encoded "·" and dashes).
- Android edge to edge (Android 15): MainActivity makes the status and navigation bars transparent and passes their heights to the page as --native-top / --native-bottom; CSS uses --sat / --sab (max of env() and those). Bar icon colour follows the theme via window.FitwiseNative.setTheme. Native changes need a new APK.
- GitHub: https://github.com/lenaaravind18/fitline (public). Every push to master builds the APK (.github/workflows/android.yml) and publishes it under Releases. Release APKs are signed with one fixed key (PKCS12, alias `fitwise`) from repo secrets ANDROID_KEYSTORE_B64, ANDROID_KEYSTORE_PASSWORD and ANDROID_KEY_ALIAS; the only other copy is in C:\Users\LenaAravindS\fitwise-signing. Never commit it. versionCode is the CI run number, so each APK installs over the last.

## Where things are
- `src/lib/jobs.ts`: job sources (Greenhouse, Lever, Ashby boards, Workday and IBM through `api/bigco.js`, Remotive, Arbeitnow).
- `src/lib/match.ts`: fit scoring. `src/lib/skills.ts`: skill catalogue (incl. AI Tools).
- `src/lib/city.ts`, `src/lib/experience.ts`: shared City and Experience filters (Home + Jobs + Scout).
- `src/lib/scout.ts` + `src/pages/Scout.tsx`: Scout, the chat job agent. Agent-style layout: Kais orb avatar (still CSS orb for older messages, WebGL only while answering), tickable job cards (`.neo-job`), "Apply to all" (saves to My jobs, starts guided apply with the first) and "I don't like these" (hides), bolt quick-actions + mic + send composer. Naukri-style apply in chat.
- `src/components/ApplySheet.tsx`: in-app apply window. `src/components/ApplyKit.tsx`: contacts, notes, tailored resume.
- `src/components/ParseLoader.tsx`: onboarding loaders with % and time left.
- `api/people.js` (Serper, LinkedIn profiles), `api/bigco.js` (Workday + IBM).

## Waiting on the user
- `SERPER_API_KEY` in Vercel (Settings > Environment Variables) for real LinkedIn contacts.
- Optional `GEMINI_API_KEY` (free, aistudio.google.com) so Scout can answer free-form questions.
- Optional Adzuna or Jooble key for TCS, Wipro, Virtusa, Deloitte, EY, KPMG.
- `LINKEDIN_CLIENT_ID` + `LINKEDIN_CLIENT_SECRET` in Vercel for Log in with LinkedIn (`api/linkedin.js`, `src/lib/linkedin.ts`, `logInWithLinkedIn` in `src/lib/account.ts`). LinkedIn app "nxtrole" needs the product "Sign In with LinkedIn using OpenID Connect" and both redirect URLs: https://nxtrole.vercel.app/api/linkedin and https://fitline-nu.vercel.app/api/linkedin. Until the keys are set the LinkedIn buttons stay hidden.

## Auto-update
- Every build writes `dist/version.json` (`vite.config.ts`); `src/lib/update.ts` checks it every 5 min and on return to the screen,
  then reloads when the app comes back to the screen or on the next tab change (never while typing or with a dialog open).
- The job feed refreshes in the background when the app returns to the screen and the cache is over 6 hours old (`src/lib/store.tsx`).
- The Android app now loads the live site (`capacitor.config.json` `server.url`), so it updates with every Vercel deploy.
  `public/offline.html` shows if it is opened offline the very first time. Existing APK installs must install one new APK
  (their saved profile does not carry over, since the app's origin changed).

## Phone UI (done)
- KEBS mobile styles in `src/index.css`: `.m-pill` filter pills, `.m-seg` segmented tabs, `.m-chip`, `.m-li` menu rows, `.m-switch`.
- `PhoneJobCard` in `src/components/JobCard.tsx` (Home + Jobs on phones). Full-screen side menu `PhoneMenu` in `src/components/TopNav.tsx`.

## Start page (done)
- `src/pages/Welcome.tsx` in the UI Arc style (uiarc.dev): a light `.arc-panel` hero with blurred colour blobs, words that
  blur in (`.arc-word`), an upload card (dashed drop zone, `.arc-cta`, `.arc-ghost`), a red error card, an uploaded-file row,
  a company logo marquee and step cards. The Kais sphere from the KEBS B2B app (`src/components/Orb.tsx`, WebGL shader in
  `orb-shader.ts`, styles `.kais-*`) floats above the headline and thinks while the resume is read. Review and matching use one centred column with an Upload > Check > Matches stepper.

## Next steps
1. Keys above (none are set in Vercel yet): SERPER for real contacts, GEMINI for free-form Scout answers, Adzuna/Jooble for big IT firms.
2. Check dark mode on a real Android phone (bars and icons); light mode is confirmed.
3. Back up C:\Users\LenaAravindS\fitwise-signing somewhere safe: without it, users must uninstall to update.

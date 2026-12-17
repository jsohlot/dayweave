# Dayweave

**A little more ready for tomorrow.**

Dayweave connects Gmail, Google Calendar, and Google Sheets to help you prepare for tomorrow. It looks for evidence of coffee purchase timing, combines your preferred lunch window with upcoming commitments, and proposes practical sleep and meal preparation. You choose the changes before the agent creates Calendar events and records the outcome in Sheets.

Built for the [Multi-App AI Agent Hackathon](https://multiappagenthackathon.com/), September 13, 2026.

## Try it

[Open Dayweave](https://jsohlot.github.io/dayweave/) · [Watch the 90-second product recording](https://jsohlot.github.io/dayweave/demo.html) · [See a failed write and retry](#calendar-and-sheets-recovery) · [Verification record](docs/VERIFICATION.md)

The hosted app includes a clearly labeled synthetic demo. The hosted Google client is configured for the owner’s test account. Other users can run the demo immediately or use their own Google OAuth client and authorized account. Gemini-assisted planning requires your own Gemini API key, entered in the app for the current page session only.

A working demo does not prove successful live integrations or predictive accuracy. See [verification evidence](docs/VERIFICATION.md) for the exact checks completed on the submitted revision.

## Calendar and Sheets recovery

The recovery demo runs Dayweave's Calendar and Sheets code against simulated responses in browser memory. It uses fictional data and requires no credentials.

**After approval.** Calendar saves one event. Sheets returns a simulated 503, leaving zero activity rows.

![Dayweave shows one Calendar event, zero Sheets activity rows, and a retry button after the simulated 503.](docs/images/recovery-partial.png)

**After retry.** Dayweave finds the original event and saves the missing Sheets row. The counts end at one event and one row.

![Dayweave shows one Calendar event and one Sheets activity row after retry, confirming no duplicate event.](docs/images/recovery-retried.png)

**After reset.** The current run starts with zero Calendar events and zero Sheets activity rows. The previous run shows both attempts for comparison.

![After reset, the live counters show zero. The previous run shows one Calendar event and zero Sheets rows after the 503, then one event and one row after retry.](docs/images/recovery-reset.jpg)

To try the recovery page locally, run `npm ci`, `npm run build`, and `npm run preview -- --base /dayweave/`. Open `http://127.0.0.1:4173/dayweave/recovery.html` and select **Approve sample event**, then **Retry Sheets log**. Select **Reset** to start at zero while **Previous run** keeps the approval and retry outcomes available for comparison. The page keeps one prior run in browser memory until reload.

## One complete workflow

1. Set tomorrow's date and your sleep target, morning preparation time, and preferred coffee/lunch windows.
2. Read relevant Gmail receipts and tomorrow's Calendar commitments. Read saved preferences from the app-created Sheet when available.
3. Generate a grounded plan. The deterministic planner owns dates, times, conflicts, and action validation. A bounded Gemini agent calls read-only planning tools and selects a focus using verified evidence; displayed explanations come from the validated plan.
4. Inspect the supporting sources and tool activity. Missing history remains missing; an email timestamp is not treated as proof of consumption.
5. Select proposed actions and review the exact Calendar events before approval.
6. Create approved events and log outcomes to Sheets. Reruns use stable event identities and recheck Calendar availability; partial failures remain visible.

Optional [food routine ideas and monthly estimates](docs/FOOD-ROUTINES.md) add two ways to explore meals: choose a protein goal for familiar merchant ideas, or enter household quantities and package-label values for a conditional monthly carbohydrate estimate. Receipt quantities are not automatically extracted, and the app does not diagnose deficiency or excess.

## External apps

| App | Reads | Approved writes |
| --- | --- | --- |
| Gmail | Recent relevant receipt messages | None |
| Google Calendar | Upcoming events on the owned primary calendar | Selected sleep, coffee, meal, or preparation blocks |
| Google Sheets | Preferences and action history from the app-created workbook | Explicitly saved preferences and approved action outcomes |

Google OAuth uses the browser token model. Access tokens stay in memory; there is no client secret or refresh token in the app. A narrow `drive.file` permission limits Sheets access to files created or opened with this app. The connection flow identifies the Google account so workbook references are not reused across accounts.

## Run locally

Use Node.js 22 or newer.

```sh
npm ci
npm run dev
```

Open `http://localhost:5173`. Start with **Demo** for synthetic scenarios. Connect Google only after [completing Google setup](docs/GOOGLE-SETUP.md).

```sh
npm test
npm run build
npm run preview
```

The app is a static Vite build. GitHub Actions verifies the project and deploys `dist/` to GitHub Pages. Its Google OAuth authorized JavaScript origin is the domain, not the repository path.

## AI and reliability

The default model is [`gemini-3.6-flash`](https://ai.google.dev/gemini-api/docs/models/gemini-3.6-flash), using the supported minimal thinking level. Set `VITE_GEMINI_MODEL` to override the public model name; overrides use that model's default thinking settings. The bounded `generateContent` loop remains limited to three requests and six read-only tool calls.

The agent's model receives minimized structured planning context, not arbitrary authority to modify accounts. Model tools are read-only. Calendar and Sheets mutations are separate, deterministic operations behind explicit user approval. The interface labels whether an actual AI request succeeded or a deterministic plan was used.

Core checks cover schedule calculations, evidence limits, sparse history, time zones, action approval, retry/duplicate behavior, changed conflicts, API failures, and prompt-injection boundaries. Exact executed results belong in [VERIFICATION.md](docs/VERIFICATION.md), rather than claims inferred from the existence of tests.

This prototype has no prospective clinical or behavioral prediction study. Its demo validates software behavior, not claims about an individual's diet, sleep quality, metabolism, or future energy levels.

## Data and limits

- Demo data is fictional and labeled.
- Real receipts establish purchases, not who ate or drank an item.
- Meeting density does not establish a need for additional carbohydrates.
- Sleep suggestions work backward from user-selected targets and commitments; they do not guarantee sleep or measure individual sleep needs.
- No payments, food orders, emails, or medical treatment actions are executed.
- Google tokens and Gemini keys never belong in Git, browser URLs, screenshots, video, or `VITE_*` build variables.
- Review [privacy](public/privacy.html) and [Google setup](docs/GOOGLE-SETUP.md).

## Planned extension

Wearable sleep and activity data could provide additional context for suggestions. This integration is planned, not connected; provider setup and each user’s authorization would be required.

## Submission materials

- [Demo video and transcript](docs/DEMO.md)
- [Verification record](docs/VERIFICATION.md)
- [Build contract](docs/BUILD-CONTRACT.md)
- [License](LICENSE)

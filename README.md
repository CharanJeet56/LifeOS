# LifeOS

A personal operating system for money, work, study and habits, with an AI coach that reads the real numbers.

LifeOS is a single-page web app that brings expenses, office hours, tasks, study, habits and fitness into one place. It runs on the desktop and as an installed Home Screen app on iPhone.

![LifeOS dashboard](docs/dashboard.png)

**Live:** [lifeos56.netlify.app](https://lifeos56.netlify.app) (private, single-owner sign-in)

*All screenshots use invented data.*

## What it does

| Area | Highlights |
| --- | --- |
| **Money** | Type `petrol 200, lunch 120, movie 350`, speak it, or paste a bank SMS. The parser splits, names and categorises each entry. Safe-to-spend is worked out every day after setting bills aside. |
| **Work** | One-tap office or home shifts, attendance calendar, hours charts, a daily routine, and an update writer that turns logs into a status message. |
| **Study and tasks** | Give it a goal in one sentence and it writes a dated task plan. Quests, points and ranks are fully editable. |
| **Autopilot** | Recurring bills, income and tasks add themselves, without duplicates. |
| **Mommo, the AI coach** | Answers from a snapshot of your own data and links patterns across spending, work, study and habits. |
| **Mommo, the agent** | Tell it what to do in one line. It suggests steps from a fixed list, the app checks each one, and nothing runs until you approve it on a card. Plain lists like "tea 30, studied 2h" are understood without AI. Every step can be undone. |
| **Mommo's desk** | One-tap answers for things the app noticed, such as a blank work day or a limit that no longer fits the month. Once a day the AI prepares a short plan. Missions track a weekly or monthly target, review it, and suggest the next one. |
| **Safe on many devices** | Each device keeps the last shared copy. If two devices change something, the changes are merged entry by entry. The app opens from its own copy, so it also works offline. |
| **LifeGram** | A small fictional nation of AI characters. Scheduled elections, a president who steps down a week before voting, manifestos you can track, self-tax laws built from AND, OR and NOT rules, tried against the last 30 days before you sign, a courtroom for broken promises, a monthly Budget Day built from real spending, and protests when tax money sits unused. |
| **Live deck** | A swipeable card on the dashboard that moves by itself: today's limit, live headlines for Hyderabad, politics, cricket and the world, and facts counted from your own history. |
| **Wrapped** | Your week, month or year as an animated story. Any slide saves as a picture with amounts hidden. |
| **Reports** | Designed daily, weekly and monthly emails, plus month-on-month analytics. |

<p>
  <img src="docs/work.png" alt="Office hours and attendance" width="49%">
  <img src="docs/lifegram.png" alt="LifeGram, the AI parliament" width="49%">
</p>

![LifeOS on a phone](docs/phone.png)

## How it is built

```mermaid
flowchart LR
  A[Browser or installed app<br/>HTML, CSS, JavaScript] -->|email sign-in| B[Supabase Auth]
  A -->|one JSON document| C[(Postgres<br/>row-level security)]
  A -->|signed-in calls| D[Edge Functions<br/>Deno, TypeScript]
  D --> E[Gemini API]
  F[Scheduled job] --> G[send-report function]
  G --> C
  G --> E
  G --> H[Email]
```

| Layer | Technology |
| --- | --- |
| Front end | Vanilla JavaScript (no framework, no build step), modern CSS, Canvas, Chart.js |
| Back end | Supabase: Postgres, Auth and Edge Functions in TypeScript on Deno |
| AI | Google Gemini, called only from the server |
| Hosting | Netlify, deployed on every push |

## Engineering notes

**Offline first, without losing data.** Every change is saved on the device straight away and synced after a short pause. A returning tab fetches the newest copy before it can write, and a device that has never seen the cloud copy may only read, so an old copy cannot overwrite newer data.

**AI that fails gracefully.** The coach and LifeGram try the newest model first. If it is slow, the next model joins the race and the first good answer wins. A failing model is rested for ten minutes. Core features keep working with no AI at all, because expense parsing and task planning have local fallbacks.

**The app counts, the AI talks.** Language models are poor at counting. When you ask about a month or an item, the app reads the period from the question, searches every record on the device and sends finished answers with it.

**Private by design.** Row-level security limits the data to one signed-in owner. API keys stay on the server. Loan and lender names are hidden on the dashboard, where other people may see the screen.

**A real app on iPhone.** Installed web apps on iOS report the wrong height and slide the page around when the keyboard opens. LifeOS measures the screen, keeps the tab bar anchored, and moves each field above the keyboard before iOS has to.

**A living dashboard, cheaply.** The palace scene is drawn on Canvas and follows the real clock from dawn to night. It stops drawing when it is off screen and respects the reduced-motion setting.

## Project structure

```text
index.html                  App shell and page templates
css/                        Base styles, theme and layout layers
js/
  core.js                   Data layer, sync, navigation, phone shell
  quicklog.js               Expense parser and quick log sheet
  work.js                   Shifts, hours charts, attendance
  autopilot.js              Recurring bills, income and tasks
  quests.js                 Points, ranks and one-sentence plans
  insights.js, reports.js   Analytics and reports
  deck.js                   Moving dashboard card: money, facts, live news
  wrapped.js                Week, month and year stories, drawn on Canvas
  lookup.js                 Reads a question, searches the full history, does the maths
  agent.js                  The steps the AI may suggest: checks, approval card, undo
  desk.js                   Things noticed, the morning plan, missions, trusted jobs
  mommo.js, lifegram.js     AI coach and AI social feed
  meeting.js                weekly cabinet meeting, written at night from the real week
  control.js, rules.js      every rule in one list, drag to arrange, and your own when-then rules
  nation.js                 Elections, governments, laws and the tax purse
  house.js                  Court, Budget Day and protests
  people.js                 Citizens, their stories and the real numbers they watch
  scene.js                  Canvas scene and dashboard stories
supabase/
  functions/                ask-mommo, ask-lifegram, house-meeting, news, send-report
  sql/lock_to_owner.sql     Row-level security policy
  sql/cron_key.sql          Secret key, so only your own scheduled jobs can send reports
sw.js                       Fast start and offline use
vendor/                     Chart.js and supabase-js, served from the same site
```

## Run your own copy

1. Create a Supabase project and a table:

   ```sql
   create table public.lifeos_data (
     id text primary key,
     data jsonb not null default '{}',
     updated_at timestamptz not null default now()
   );
   ```

2. Add one user under **Authentication**, put that user's id into `supabase/sql/lock_to_owner.sql`, and run the file.
3. Set `SUPA_URL` and `SUPA_KEY` at the top of `js/core.js`, and the report URL in `js/reports.js`, to your own project. The anon key is meant to be public. Access is controlled by the policy in step 2.
4. Add the server secrets and deploy the functions:

   ```bash
   supabase secrets set GEMINI_API_KEY=... GMAIL_USER=... GMAIL_APP_PASSWORD=...
   supabase functions deploy ask-mommo ask-lifegram house-meeting send-report news
   ```

5. For automatic email reports, run `supabase/sql/cron_key.sql`, then create the cron jobs with that header.
6. Serve the folder with any static server:

   ```bash
   npx serve .
   ```

## Author

**Dandetkar Charan Jeet**, MuleSoft developer in Hyderabad, India

[GitHub](https://github.com/CharanJeet56) · [LinkedIn](https://www.linkedin.com/in/charan-jeeth-95bb0524a)

# Salif architecture

## 1. The whole system

```mermaid
flowchart TB
  subgraph laptop["Developer's laptop (private)"]
    log["call-log.csv<br/>source of truth for phone reports"]
    imp["import script"]
    codes["code scripts<br/>make / revoke"]
  end
  subgraph repo["Public repo"]
    fac["GRID3 clinic list<br/>+ duplicates to hide"]
  end
  subgraph vercel["Vercel (free Hobby plan)"]
    web["Static web app<br/>includes the clinic list"]
    api["API<br/>one Vercel Function"]
  end
  subgraph neon["Neon (free plan)"]
    db[("Postgres")]
  end
  subgraph phone["Phone"]
    app["Salif app"]
    saved["Saved copy<br/>for offline use"]
  end
  ussd["USSD simulator"]

  log --> imp -->|"only with --remote"| db
  codes -->|"only with --remote"| db
  fac -->|"on start"| db
  fac -->|"at build"| web
  db <--> api
  web --> app
  app <-->|"/api"| api
  app <--> saved
  ussd --> api
```

**Cost: $0.** Vercel Hobby and Neon Free need no payment card. Neon's database sleeps after 5 minutes without use and wakes on the next request.

**If the API or database fails:** the web app carries the clinic list inside it, so a first-time visitor still gets clinics, wards and distances.

## 2. A patient checks a medicine

```mermaid
sequenceDiagram
  actor P as Patient
  participant A as App on phone
  participant S as API
  participant D as Postgres
  P->>A: Chooses a medicine
  A->>S: GET /api/status
  alt API answers
    S->>D: Latest report per clinic and medicine
    D-->>S: State, time, source
    S-->>A: Status and text
    A->>A: Save a copy
  else Offline or API down, saved copy exists
    A->>A: Use the copy and recalculate every age
  else Offline or API down, nothing saved
    A->>A: Show clinics with "Couldn't load stock reports"
  end
  A-->>P: Clinics, each with the age of its report
```

"Couldn't load stock reports" and "No report yet" mean different things and must never be swapped. The patient's location stays on the phone; it is never sent to the API.

## 3. How a report gets in

```mermaid
flowchart LR
  call["Phone call"] --> row["Row in call-log.csv"]
  row --> ok{"Answered and<br/>OK to publish?"}
  ok -->|no| stop["Stays private"]
  ok -->|yes| db[("stock_report")]

  form["Clinic form"] --> limit{"Within limits?"}
  limit -->|no| r429["429"]
  limit -->|yes| code{"Code matches<br/>this clinic?"}
  code -->|no| r401["401, logged without the code"]
  code -->|yes| valid{"All items valid?"}
  valid -->|no| r400["400, nothing saved"]
  valid -->|yes| db
  db --> latest["Newest report wins"]
```

**Undoing a report:** correct the call log and import again, or revoke a clinic's code and remove its form reports with one script.

## 4. How old is it?

```mermaid
stateDiagram-v2
  [*] --> None: no report
  None --> Fresh: report arrives
  Fresh --> Stale: 48 hours
  Stale --> History: more than 7 days
  Stale --> Fresh: new report
  History --> Fresh: new report
```

Age is worked out each time it is shown and is never stored. The server, the app and USSD all use the same function.

## 5. Data

```mermaid
erDiagram
  FACILITY ||--o{ STOCK_REPORT : "has"
  ITEM ||--o{ STOCK_REPORT : "is about"
  FACILITY ||--o| REPORT_CODE : "has"
  FACILITY {
    text id
    text name
    text ward
    float lat
    float lng
    bool location_approximate
    bool hidden
  }
  ITEM {
    text id
    text display_name
  }
  STOCK_REPORT {
    text state
    timestamptz reported_at
    text source
    text reporter_label
  }
  REPORT_CODE {
    text code_hash
    bool active
  }
```

No patient data is stored. Hosting providers may keep IP addresses in their own logs.

## 6. What happens when something fails

| Failure | What the user sees | How it's handled |
|---|---|---|
| Phone offline | Saved clinics and reports, with correct ages | Saved copy; ages recalculated |
| App left open and resumed days later | Correct ages | Recalculated on resume and every minute |
| Database asleep or slow | A short wait, then the reports | Neon wakes on request; 8-second timeout and one retry |
| Free-plan limits reached | Saved reports or "Couldn't load stock reports" | Usage is far below the limits; checked in Task 6 |
| API or database down | Clinics still listed; saved reports or "Couldn't load stock reports" | Clinic list is inside the web app |
| Phone clock wrong (set in the past) | "Your phone's date looks wrong"; ages never younger than at the last download | Uses the later of phone time and server time |
| False report through a clinic's code | Visible until removed | Revoke script; newest report wins |
| Someone floods the report form | Some clinics may briefly see "Too many tries" | Limits per address and for the whole server |
| Laptop lost | App keeps working | Keep a private backup of `private/` |

## 7. Decisions

| Decision | Alternative | Why |
|---|---|---|
| Vercel Functions and Neon, both free | Railway (free plan sleeps; paid plan costs $5 a month) | $0, no payment card, and the API doesn't sleep |
| One package with a `shared/` folder | Separate web and API packages | The age rules must be identical on both sides |
| Call log replaces all phone reports on import | Add new rows only | Corrections and withdrawn permission always apply |
| A code per clinic | Accounts, or one shared code | Can be revoked separately, without user accounts |
| In-process Postgres on the laptop | SQLite | The same SQL locally and live; counts cast in SQL because the two drivers return different types |
| Practice mode for the report form | A demo clinic on the live site | Judges can try the form, and no made-up data reaches the live database |
| Limits stored in Postgres | In memory, or Redis | Vercel may run several copies of the function; no extra service |

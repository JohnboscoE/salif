# Salif: check before you travel

**Track:** Social impact · **Live app (real clinics):** https://salif-xi.vercel.app · **Demo for judges:** https://salif-demo.vercel.app (code for Sample Clinic North: `TEST-2345`) · **Code:** https://github.com/JohnboscoE/salif

> Numbers marked ⟦like this⟧ come from `npx tsx scripts/call-stats.ts` on the day of submission. No other figure in this write-up comes from my calls.

## The problem

At Kujama Primary Health Centre, the headquarters of Chikun Local Government Area in Kaduna State, mothers walk more than 17 km and are turned away because the medicines are out of stock ([Nigeria Health Watch](https://nigeriahealthwatch.com/articles/community-health-watch/kujama-phc-faces-drug-stockouts-and-patient-neglect-amid-renovations/)). Nationally, Nigeria has about 30,000 primary health centres, and only around 10% are functional and operational ([BusinessDay](https://businessday.ng/news/article/painkillers-among-least-available-healthcare-drugs/)).

For a pregnant woman or the carer of a sick child, a wasted journey on foot is not a small thing. Salif answers one question before they set out: **did this clinic say it has the medicine I need, and how long ago?**

## What I built

Salif covers the 65 public primary health clinics in Chikun and 8 medicines for mothers and children: oxytocin, magnesium sulphate, misoprostol, iron and folic acid, tetanus vaccine, ORS and zinc, paracetamol and amoxicillin. Three of those eight — oxytocin, magnesium sulphate and misoprostol — are administered by staff during delivery rather than collected at a counter, and are included as a signal of whether a clinic is equipped for a safe delivery.

- **Find a clinic.** Pick a medicine. Clinics that reported it in stock in the past 7 days come first, then the rest by ward, or by distance if you share your location.
- **Every report shows its age.** Each report is a stamp on the clinic's stock card. Under 48 hours it's sharp. Up to 7 days it fades and says "may have changed". After that it only shows the date: "Not confirmed recently". A bar under each row fills as the report gets older, so you can read the age at a glance in bright sun.
- **It never pretends to know.** A clinic that has never reported says "No report yet". If the reports can't be loaded, it says "Couldn't load stock reports" instead, so a network failure never looks like an empty shelf.
- **Built for cheap phones and bad signal.** The app is about 80 KB compressed, uses no downloaded fonts, and works offline once opened. It shows what it last saved, with the date. Ages are recalculated on the phone, so an app left closed for days never says "reported today".
- **Clinics report with their own code.** Each clinic gets its own code, which is stored scrambled and can be cancelled on its own. Wrong codes are rate-limited and logged without the code. Staff can try the form in practice mode without saving anything.
- **A USSD menu for phones without data.** It goes medicine → ward → clinic, each screen under 182 characters, in Africa's Talking's format. In the app it's a simulator, labelled "Simulator. This is not a live phone code." A real code in Nigeria takes 3 to 6 months through the NCC ([Africa's Talking](https://help.africastalking.com/en/articles/2285287-how-long-does-it-take-to-get-onboarded-in-nigeria)).

**Who it's for in practice.** Salif is for someone who already knows which medicine they need — a repeat prescription, an ongoing condition, a routine antenatal visit. It answers where to get it, not what to take, and it reserves nothing: you still collect at the clinic. And not one smartphone per patient. Nigeria's often-quoted 75% smartphone figure comes from a study of 12 major cities ([KPMG](https://kpmg.com/ng/en/insights/2026/09/nigeria-smartphone-study.html)), not rural Chikun. The realistic user is one person per ward who checks for others: a Ward Development Committee member, a community health worker or a birth attendant ([WDCs as PHC gatekeepers](https://pmc.ncbi.nlm.nih.gov/articles/PMC5266446)).

## Where the reports come from

This week, almost every report comes from a phone call. I call a clinic, ask the officer in charge about each medicine, and publish the answers only if they agree. Every attempt is logged, including no answer.

⟦I called A clinics in Chikun. B answered. C agreed to have their answers published.⟧

If results are thin, that is the finding: reaching clinics by phone is hard, which is why the long-term answer is data the state already holds (see below).

**What a clinic code proves, and what it doesn't.** A report sent with a clinic's code proves someone holding that code sent it. It doesn't prove a health worker looked at the shelf. The app says so: "These are the clinic's own reports. Nobody has checked the shelf. Stock can change the same day."

## This is not a new idea

Patients and health workers have reported stockouts by phone since the 2009 Stop Stock-Outs campaign in East and Southern Africa ([PCWorld](https://www.pcworld.com/article/524648/mobiles_help_put_a_stop_to_drug_stockouts.html)). In South Africa's Stop Stock Outs Project, 58% of reports came from patients ([Health-e](https://health-e.org.za/2014/06/13/opinion-helping-fix-system/)). SMS for Life 2.0 launched in Kaduna State in 2016 for health workers to report stock weekly ([Civil Service World](https://www.civilserviceworld.com/in-depth/article/sms-for-life-how-smartphones-are-helping-track-stock-levels-of-essential-medicines)). Nigeria runs a national logistics system, NHLMIS ([UNFPA](https://nigeria.unfpa.org/en/node/34287)), and a DHIS2 vaccine logistics system ([DHIS2](https://dhis2.org/nigeria-vaccine-logistics/)).

The closest is the Kaduna State Primary Health Care Board's own **Drugs Tracking** system ([kdsphcb.com](https://www.kdsphcb.com/)), which describes live stock by facility, for authorised staff. I couldn't confirm how widely it's used. **Famasi Africa** shows patients which pharmacies stock their medicine, but those are private pharmacies.

All of these report to staff, managers or ministries, or cover private pharmacies. **I found no service showing patients the stock at public clinics in Chikun before they travel.** That's the gap Salif fills, not "the first ever".

## Limits

- **Reports are what the clinic said.** Nobody checks the shelf.
- **Few reports.** Most clinics have no report yet. The live app says so honestly rather than filling gaps.
- **One area, 8 medicines, English only.** Hausa needs a fluent reviewer, not machine translation. All the wording is in one file, ready for it.
- **The clinic list comes from GRID3.** Some locations are approximate, and the app says so. I asked for access to the national Health Facility Registry API and haven't received it, so the list hasn't been cross-checked there.
- **USSD is a simulator.**
- **The demo site** uses two made-up clinics and is labelled "Demo data" on every screen. Sends there reset when its server restarts.

## What's next

1. Ask the State Primary Health Care Board whether Salif could show patients the in-stock information Drugs Tracking already holds, rather than collect it again.
2. Work with Ward Development Committees for regular reporting.
3. Start the NCC process for a real USSD or SMS code.
4. Hausa, with a native speaker.
5. A second LGA, to test whether the model travels.
6. Spot checks of reported against actual stock. Without them, Salif can't claim to be reliable.

## Credits

- **Data:** GRID3 Nigeria Health Facilities v4.0 (October 2026), https://data.grid3.org/datasets/GRID3::grid3-nga-health-facilities-v4-0/about
- **Libraries:** React and React DOM, Vite and @vitejs/plugin-react, TypeScript, Vitest, node-postgres (`pg`), PGlite (ElectricSQL), tsx.
- **Services, all on free plans:** Vercel (hosting), Neon (Postgres), GitHub.
- **AI tools:** built with Claude Code (Anthropic, Claude Opus 5.5) for research, design, code and tests. Every decision and every call is mine.
- **Sources:** linked inline above.

# Salif screen design

Chosen on 15 Dec 2026: **Option A, the clinic's stock card, with the 7-day age bar from Option B.** Mockups (throwaway, not in the repo) were shown at 360 px wide.

The idea: each report looks like an ink stamp on the paper stock card a clinic dispensary keeps. A new report is a sharp stamp. As it ages the stamp fades to a dashed outline, and after 7 days it is gone and only the date is left. Under each row, a 7-day bar fills as the report gets older, so the age reads at a glance in bright sun.

## Who it is for

A pregnant woman or a community health worker on a cheap Android phone, outdoors, one hand, slow or no data.

She already knows which medicine she is after — a repeat prescription, an ongoing condition, a routine antenatal visit. Salif answers where to get it, not what to take, so no screen suggests a medicine for a symptom.

## Colours

All text pairs pass WCAG AA (4.5:1); graphics pass 3:1. Status is never shown by colour alone: every stamp has its state in words, and every row has the full status sentence.

| Use | Colour | On | Contrast |
|---|---|---|---|
| Ink: text, fresh stamp, filled bar | `#14306e` navy | white | 12.5:1 |
| Header text | white | `#14306e` | 12.5:1 |
| Header small print | `#e3eaf8` | `#14306e` | 10.4:1 |
| Secondary text | `#3d4a6b` | white | 8.8:1 |
| Running low stamp | `#7a4a00` brown | white | 7.5:1 |
| Out of stock stamp | `#a4161a` red | white | 7.8:1 |
| Stale stamp border, faded bar | `#6f7c9c` | white | 4.2:1 |
| Empty bar segment, medicine tile | `#e8ecf3` | (track) | faded bar on it 3.5:1, navy icon on it 10.6:1 |
| Dated history stamp | `#4a5160` | `#eef1f6` | 7.0:1 |
| No report stamp | `#4a5160` | white | 8.0:1 |
| "Couldn't load" panel | `#5c3300` | `#fff4e5` | 10.0:1 |
| Row dividers | `#d6e4f5` | white | decoration only |
| Unselected medicine button border | `#6f7c9c` | white | 4.2:1 |

## Type

System fonts only (`Roboto, system-ui, -apple-system, "Segoe UI", sans-serif`); nothing to download.

| Use | Size / weight |
|---|---|
| Page heading | 28 px / 800, line-height 1.1 |
| Clinic or medicine name | 18 px / 700 |
| Stamp date | 20–22 px / 800, tabular figures |
| Stamp state | 15 px / 800 |
| Body, status sentence | 16 px / 400–700 |
| Ward, distance, small print | 14 px; nothing smaller than 13 px |

## Spacing and size

- Screen padding 16 px. Rows: 14 px top and bottom, 1 px divider.
- Stamp: 7.4 rem wide (118 px at normal text size, and it grows with the text), 3 px border, 4 px corners, turned 2° when sharp (fresh, low, out); straight when stale.
- Age bar: 7 segments, 8 px tall, 3 px gaps, full row width, under the row.
- With large text (200%) there is no room beside the name, so the stamp wraps under it; the name is never squeezed.
- Every tap target at least 48 px tall: medicine buttons, "Use my location", rows, "Try again", "Update stock".

## The five states

| State | Stamp | Bar | Sentence (from `describeStatus`) |
|---|---|---|---|
| Fresh (under 48 h) | Solid border in the state's colour (navy, brown or red), turned 2°; state and date | Navy, filled to the day count (today = 1 segment) | "In stock — reported by the clinic today" |
| Stale (48 h – 7 days) | Dashed `#6f7c9c` border, straight, `#3d4a6b` text | `#6f7c9c`, filled to the day count | "Reported in stock 5 days ago — may have changed" |
| Dated history (over 7 days) | No border; `#eef1f6` fill; "Not confirmed recently" and the date | Empty | "Not confirmed recently. Last reported in stock on 3 Dec" |
| No report yet | Dotted `#6f7c9c` border; "No report yet" | Empty | "No report yet" |
| Couldn't load | No stamp. A `#fff4e5` panel with "Couldn't load stock reports" and a "Try again" button | None | never "No report yet" |

"Not normally stocked here" uses the fresh or stale stamp in navy. It is a fact about the clinic, not a shortage.

## Screens

- **Find:** navy header with "Demo data" when in demo mode, the heading "Check before you travel" and one line. Then the 8 medicines as wrapping buttons (selected: navy fill, white text), "Use my location", then the groups. Group headings are 17 px / 800 with a 2 px navy rule under them.
- **Clinic:** navy header with "All clinics", the clinic name, ward and straight-line distance. A two-column list ("Medicine", "Last report"), one stamp per medicine and the bar under each, then the "clinic's own reports" line and a boxed "Work at this clinic? Update stock".

## Added in the design polish (16 Dec 2026)

Ideas taken from a notification-feed component the developer shared, kept to what suits cheap phones and slow data (no new libraries):

- **Medicine tile.** On the clinic page and the report form, each medicine has a small drawing of its form on a 36 px `#e8ecf3` tile: vial (oxytocin, magnesium sulphate), syringe (tetanus vaccine), blister pack (tablets), capsule (amoxicillin), sachet (ORS and zinc). Tablets are a blister pack because a round tablet with a line through it reads as a "not allowed" sign. Not on the Find buttons: there the icons pushed the buttons from 4 rows to 6 and the clinics down the screen.
- **A sent report lands.** For 2 minutes after a clinic sends stock, the stamps for the medicines it sent press down once (scale 1.12 to 1, 420 ms) with one ring (900 ms), on the clinic page. Only when the refreshed report is the one just sent. Nothing moves with "reduce motion" on, and nothing else on Salif animates by itself.
- **Send becomes Sent.** After sending, the result ("Sent", "2 medicines updated. Thank you.", "Back to the clinic") takes the Send button's place, under the choices, which stay visible and locked; the result takes keyboard focus. Practice mode says "Practice only. Nothing was saved."
- **USSD simulator.** Three dots while it waits for the next menu, read out as "Waiting for the reply".

Checked on 16 Dec 2026 with demo data: 360 px and 1280 px wide, 200% text, keyboard only (every control on all five screens shows the focus ring), and greyscale (every state still reads by its words and its border).


## Front page (16 Dec 2026)

The site's front page (`web/index.html`) explains Salif to anyone in about 30 seconds; the app moved to `/app/`. Old links (`/#/clinic/…`) are forwarded there, and the installed app opens there (`start_url`). Offline, any page opens the saved app.

- **The one moving part is a short film in a drawn phone**, made of the app's own stamps and age bar: the long walk that ends in "Out", checking first, a report ageing from sharp to dashed to dated history (16 → 19 → 24 Dec, with the bar filling), staff sending a report with their code, and the USSD menu labelled as a simulator. Clinic names in it are "Clinic A/B/C", marked "Example clinics"; the USSD wards are the real menu's.
- It has Pause and step buttons, pauses when off screen or in a background tab, and with reduced motion shows a still picture that changes only when a step is picked. Screen readers get the five steps as a list; the drawing is hidden from them.
- Below it, static: what each stamp means, where reports come from, what Salif covers, what it can't do. Same colours, system fonts, no images or web fonts; about 7.5 KB compressed with its script and styles.
- Checked at 360 px (no sideways scroll in any scene) and 1280 px (text left, film right).

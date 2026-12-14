# Salif screen design

Chosen on 15 Dec 2026: **Option A, the clinic's stock card, with the 7-day age bar from Option B.** Mockups (throwaway, not in the repo) were shown at 360 px wide.

The idea: each report looks like an ink stamp on the paper stock card a clinic dispensary keeps. A new report is a sharp stamp. As it ages the stamp fades to a dashed outline, and after 7 days it is gone and only the date is left. Under each row, a 7-day bar fills as the report gets older, so the age reads at a glance in bright sun.

## Who it is for

A pregnant woman or a community health worker on a cheap Android phone, outdoors, one hand, slow or no data.

## Colours

All text pairs pass WCAG AA (4.5:1); graphics pass 3:1. Status is never shown by colour alone: every stamp has its state in words, and every row has the full status sentence.

| Use | Colour | On | Contrast |
|---|---|---|---|
| Ink: text, fresh stamp, filled bar | `#14306e` navy | white | 12.5:1 |
| Header text | white | `#14306e` | 12.5:1 |
| Header small print | `#c9d6f0` | `#14306e` | 8.6:1 |
| Secondary text | `#3d4a6b` | white | 8.8:1 |
| Running low stamp | `#7a4a00` brown | white | 7.5:1 |
| Out of stock stamp | `#a4161a` red | white | 7.8:1 |
| Stale stamp border, faded bar | `#6f7c9c` | white | 4.2:1 |
| Empty bar segment | `#e8ecf3` | (track) | faded bar on it 3.5:1, navy on it 10.2:1 |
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
- Stamp: 112–124 px wide, 3 px border, 4 px corners, turned 2° when sharp (fresh, low, out); straight when stale.
- Age bar: 7 segments, 8 px tall, 3 px gaps, full row width, under the row.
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

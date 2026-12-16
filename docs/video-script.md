# Video script (2 minutes maximum)

Post on X with `#zurahack`, tagging `@zura_hack`. Record on Saturday 19 Dec, while reports are fresh. Show the **demo site** (https://salif-demo.vercel.app) for the clinic steps, with its "Demo data" banner in view. Never show a real clinic's code.

Numbers in ⟦brackets⟧ come from `npx tsx scripts/call-stats.ts` that day. Always say how many answered, not only how many you called. If few answered, lead with that.

| Time | Screen | Say |
|---|---|---|
| 0:00–0:15 | Live app, Find screen, real clinics | "At Kujama health centre in Chikun, mothers walk over 17 kilometres and are turned away because the medicine is out. This week I called ⟦A⟧ clinics in Chikun. ⟦B⟧ answered. Here's what a pregnant woman, or the health worker in her ward, can now check before walking there." |
| 0:15–1:00 | Demo site: pick oxytocin, open Sample Clinic North, point at stamps and bars | "Pick a medicine. Clinics that reported it in the past week come first. Every report shows how old it is: a sharp stamp today, fading after two days, and after a week just the date. If a clinic never reported, it says so. If the network fails, it says that instead, so a bad connection never looks like an empty shelf. It works offline and on cheap phones." |
| 1:00–1:20 | Demo site: "Update stock", choose a medicine, type `TEST-2345`, Send, back to the clinic: the stamp presses down | "Clinic staff update stock with their clinic's own code. The code shows someone from the clinic sent it. It doesn't prove anyone checked the shelf, and the app says that." |
| 1:20–1:35 | About → "Try the USSD simulator": 1, ward, clinic | "For phones without data, the same answers as a USSD menu. This is a simulator: a real code takes months through the NCC." |
| 1:35–2:00 | Back on the live app | "Limits: these are the clinics' own reports, few so far, one area, English only. Next: ask the state board to show patients the stock data it already tracks, and work with ward committees. Salif. Check before you travel." |

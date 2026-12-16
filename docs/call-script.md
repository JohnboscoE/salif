# Salif call script

English draft. If you use Hausa, have a fluent speaker prepare it; don't rely on machine translation.

## Before each call
- Open `docs/call-list.csv` and `private/call-log.csv`.
- Log **every** attempt, including no answer. The non-response rate is a real finding.
- Call in working hours. Try a clinic at most twice a day.

## Call 1: the state board (Tuesday morning)

> Good morning. My name is [name]. I'm an independent developer building a free tool called Salif. It helps patients in Chikun check whether a health centre has a medicine before they travel. I'm not from the government or a company.
>
> 1. Who is the right person to speak to about health centres in Chikun?
> 2. Could you share the official phone number for the Chikun health office, and for the health centres?
> 3. I saw that the Board has a Drugs Tracking system. Is it in use in Chikun, and who could I ask about sharing basic in-stock information with patients?
> 4. Are you happy for me to call the health centres directly, or is there a permission I need first?

If they say you need permission, **stop and get it** before calling clinics.

## Call 2: a clinic

> Good morning. Is this [clinic name]? May I speak to the officer-in-charge, or whoever handles medicines?
>
> My name is [name]. I'm an independent developer building a free tool that helps patients check medicines before they travel. I'm not from the government, and this is not an inspection. I have a few quick questions, about three minutes. You can skip any of them. Is now a good time?

### 1. Medicines

> For each one, please tell me if you have it today, are running low, or are out.

1. Oxytocin injection
2. Magnesium sulphate
3. Misoprostol
4. Iron and folic acid tablets
5. Tetanus vaccine
6. ORS and zinc
7. Paracetamol
8. Amoxicillin

Log each answer as `in`, `low`, `out`, `not_stocked`, `dont_know` or `skipped`.

`not_stocked` means the clinic never carries it. Don't count that as a stockout. If they have only one of a pair (ORS but no zinc), log `low` and write which one in the notes.

### 2. Permission

> May I show this to patients, with today's date, as "reported by the clinic"? I won't publish your name or number.

If no, log `ok_to_publish` as `no`. **Don't publish that clinic's answers**, and don't count its stock results in the video.

### 3. Next call

> Stock changes quickly. May I call again on Thursday or Friday to update it? Is anyone there at the weekend?

Also ask the clinic's `question_to_settle` from the call list, if it has one.

### 4. A code to update Salif themselves

Only if they said **yes** in step 2, and only to the officer-in-charge (or someone they name). Only on a number from an official source: check `where_number_came_from` in the call list. If someone else answered, ask when the officer-in-charge is in and call back.

> Would you like to update Salif yourselves, without waiting for my call? I can give the clinic a private code. Anyone at the clinic who has it can open Salif on a phone and change what it shows for your clinic. It only works for your clinic.

If yes:

1. Run `npx tsx scripts/make-code.ts <facility_id> --remote --yes`. The `facility_id` is in the call list. The code is shown once.
2. Read it out slowly, in two halves (`ABCD`, then `EFGH`), and ask them to read it back.
3. Tell them:
   > Open salif-xi.vercel.app, tap "Check a clinic", find your clinic, then tap "Update stock" and enter the code. Please keep the code inside the clinic. If it gets out, or you want a new one, call me and I'll switch it off.
4. If they can't write it down, you may send it by SMS **to the same official number only**.
5. Log `code given` and the holder's **role** in `notes`. **Never write the code itself** in the log, the notes or anywhere else. If it's lost, make a new one: that replaces the old one.

If no, that's fine: you'll keep updating by phone.

> Thank you. That could save someone a wasted journey.

## If they say...
- **"Who sent you?"** Nobody. It's an independent project, and they're free to say no.
- **"Send a letter."** Ask who to address it to and log it. Don't push.
- **"We can't share that."** Thank them and log `refused`.
- **They need to attend to a patient.** End the call and try later.
- **"Someone else is using our code"**, or reports look wrong: run `npx tsx scripts/revoke-code.ts <facility_id> --remove-reports --remote --yes`. That switches the code off and removes the reports sent with it (never your phone reports). Offer a new code on the next call.
- **"We don't want to report any more."** Switch the code off the same way, without `--remove-reports` unless they ask.

## Rules
- Log the person's **role**, never their name.
- Never record the call without asking.
- Never guess an answer or fill in a blank afterwards.
- Never write down, screenshot or share a clinic's code. Only the clinic keeps it.
- Never give medical advice or tell anyone where to go for treatment.

## Outcomes to log
`answered`, `no_answer`, `number_dead`, `wrong_number`, `call_back_later`, `refused`

# Salif API

All endpoints except `POST /api/reports` and `POST /api/ussd` are `GET`. All but `/api/ussd` return JSON, and send `Cache-Control: no-store`. Times are UTC ISO 8601; `generated_at` is the server's clock when the answer was made, so the app can recalculate ages later on the phone.

Every `text` field is the same sentence the app and USSD show, made by `describeStatus` in `shared/freshness.ts`. It says "reported", never "confirmed".

## `GET /api/health`

```json
{"ok":true}
```

## `GET /api/facilities`

The public primary health facilities in Chikun LGA from GRID3 (v4.0, Oct 2026), minus any hidden as duplicates, and the 8 medicines. `location_approximate` is true where GRID3 flags a location problem. Shortened to two of each here:

```json
{
  "generated_at": "2026-12-14T23:04:23.407Z",
  "facilities": [
    {
      "id": "SN_6276B213D4",
      "name": "Ag Lima Community Clinic And Maternity",
      "ward": "Sabon Tasha",
      "type": "Primary Health Clinic",
      "lat": 10.4438758,
      "lng": 7.4527713,
      "location_approximate": false
    },
    {
      "id": "SN_7185BE0AA4",
      "name": "Babansaura Health Centre",
      "ward": "Rido",
      "type": "Clinic",
      "lat": 10.5090971,
      "lng": 7.4746179,
      "location_approximate": true
    }
  ],
  "items": [
    {
      "id": "oxytocin",
      "name": "Oxytocin"
    },
    {
      "id": "magnesium_sulphate",
      "name": "Magnesium sulphate"
    }
  ]
}
```

## `GET /api/status?facility=&item=`

The latest report for each clinic and medicine. Both parameters are optional.

- With `facility`, every medicine is returned, including ones with no report (`freshness: "none"`, `text: "No report yet"`).
- Without `facility`, pairs with no report are left out to save data.

`freshness` is `fresh` (under 48 hours), `stale` (48 hours to 7 days), `history` (over 7 days) or `none`. `source` is `staff_reported` or `phone_reported`.

```json
{
    "generated_at": "2026-12-14T23:04:23.623Z",
    "statuses": [
        {
            "facility_id": "SN_53F204432A",
            "item_id": "oxytocin",
            "state": null,
            "freshness": "none",
            "reported_at": null,
            "source": null,
            "text": "No report yet"
        }
    ]
}
```

## `POST /api/reports`

Clinic staff send their clinic's stock with the code the Salif team gave the clinic. Body (JSON, at most 10 KB):

```json
{ "facility_id": "SN_…", "code": "ABCD-EFGH", "states": { "oxytocin": "in_stock", "misoprostol": "out" } }
```

- `states` holds one or more of the 8 medicines, each `in_stock`, `low` or `out`. Medicines not sent are left as they were. One bad value rejects the whole report.
- The code is checked without regard to case, spaces or the hyphen. Only a salted scrypt hash is stored, and the code is never logged.
- The server sets the report time; any time in the body is ignored. Reports are saved as `staff_reported`.
- **Practice mode:** `"practice": true` with the code `PRACTICE` and any listed clinic runs every check and saves nothing, so anyone can try the form on the live site:

```json
{"saved":0,"practice":true}
```

Limits, stored in the database so they hold across every running copy of the API: 60 code checks a minute for the whole server, and 20 of those from any one address; 5 wrong codes per address and clinic in 15 minutes; 6 accepted reports per clinic in 24 hours. Past a limit the answer is 429 `too_many`.

A wrong code, another clinic's code, a turned-off code and an unknown clinic all get the same answer:

```json
{"error":{"code":"bad_code","message":"That code doesn't match this clinic."}}
```

## `POST /api/ussd`

For a USSD gateway such as Africa's Talking. The body is form-encoded (`sessionId`, `serviceCode`, `phoneNumber`, `text`); only `text` is read, and nothing is stored or logged. The answer is `text/plain`, starting `CON` (another menu follows) or `END`, and never over 182 characters. The menu goes medicine → ward → clinic; `0` shows the next page.

```text
POST text=          → CON Salif: which medicine?  1 Oxytocin … 8 Amoxicillin
POST text=1         → CON Which ward?  1 Chikun … 12 Yelwa
POST text=1*3       → CON Which clinic?  1 Daji PHC … 0 More
POST text=1*3*0*12  → END Unguwan Madaki Health Centre
                      Oxytocin: No report yet
```

The app has a simulator for this at `#/ussd`. It is not a live phone code.

## Errors

```json
{
    "error": {
        "code": "unknown_facility",
        "message": "There is no clinic with that ID."
    }
}
```

| Code | HTTP |
|---|---|
| `invalid_report` | 400 |
| `bad_code` | 401 |
| `unknown_facility`, `unknown_item`, `not_found` | 404 |
| `method_not_allowed` | 405 |
| `too_large` (body over 10 KB) | 413 |
| `too_many` | 429 |
| `server_error` (the database message is logged, never returned) | 500 |

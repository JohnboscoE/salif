# Salif API

All endpoints are `GET`, return JSON, and send `Cache-Control: no-store`. Times are UTC ISO 8601; `generated_at` is the server's clock when the answer was made, so the app can recalculate ages later on the phone.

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
| `unknown_facility`, `unknown_item`, `not_found` | 404 |
| `method_not_allowed` | 405 |
| `too_large` (body over 10 KB) | 413 |
| `server_error` (the database message is logged, never returned) | 500 |

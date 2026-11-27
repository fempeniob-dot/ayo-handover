# Huawei Health Kit: what the CLI relies on

Checked against Huawei's official developer documentation on 2026-11-26. If Huawei changes these, update `src/huawei-map.js` and `src/sources/huawei-kit.js`.

## Sign-in (OAuth 2.0 authorization code)
Source: [Obtaining an Access Token](https://developer.huawei.com/consumer/en/doc/HMSCore-Guides/web-get-access-token-0000001050048946)
- Authorize: `https://oauth-login.cloud.huawei.com/oauth2/v3/authorize?response_type=code&access_type=offline&client_id=…&redirect_uri=…&scope=…&state=…`
  - `access_type=offline` makes Huawei return a refresh token.
  - `state` must match `^[0-9a-zA-Z:/\.]+$`.
- Token: `POST https://oauth-login.cloud.huawei.com/oauth2/v3/token`, form-encoded: `grant_type=authorization_code`, `code`, `client_id`, `client_secret`, `redirect_uri`.
  - The response holds `access_token`, `refresh_token` and `expires_in` (3600).
- Refresh: same endpoint, `grant_type=refresh_token`.

## REST API
Source: [API Usage](https://developer.huawei.com/consumer/en/doc/HMSCore-References/rest-overview-0000001254420693)
- **Base URL:** `https://health-api.cloud.huawei.com/healthkit/v2/`
- **Headers:**
  - `Content-Type: application/json`
  - `Authorization: Bearer <token>`
  - Recommended: `x-client-id` (app ID), `x-version` (client version), `x-caller-trace-id` (request ID)
- **`x-health-app-privacy` response header:**
  - `1` = authorized in the Huawei Health app
  - `2` = the user has **not** authorized in the Huawei Health app
  - `3` = not a Huawei Health user

### Daily statistics
Source: [Querying Sampling Data Statistics of Multiple Days](https://developer.huawei.com/consumer/en/doc/HMSCore-References/sampleset_daily_polymerize-0000001078113560)
- Request: `POST sampleSet:dailyPolymerize` with body `{ dataTypes: [...], startDay: "yyyyMMdd", endDay: "yyyyMMdd", timeZone: "+0800" }`
  - At most 31 days and 20 types per request.
- Response: `group[]` (`startTime`/`endTime` in ms) → `sampleSet[]` → `samplePoints[]` (times in **nanoseconds**) → `value[]` of `{ fieldName, floatValue | integerValue }`.

### Individual readings
Source: [Querying Sampling Data Details](https://developer.huawei.com/consumer/en/doc/HMSCore-References/sampleset_polymerize_detailed-0000001050114864)
- Request: `POST sampleSet:polymerize` with body `{ polymerizeWith: [{ dataTypeName }], startTime, endTime }`
  - Times in ms, at most 30 days per request.
- Response: the same shape as daily statistics.

## Data types, fields and read scopes
Each type's own documentation page:

| What | Detail type → fields | Daily statistics type → fields | Read scope |
|---|---|---|---|
| Heart rate | `com.huawei.instantaneous.heart_rate` → `bpm` | `com.huawei.continuous.heart_rate.statistics` → `avg`, `max`, `min`, `last` | `https://www.huawei.com/healthkit/heartrate.read` |
| Resting heart rate | `com.huawei.instantaneous.resting_heart_rate` → `bpm` | `com.huawei.continuous.resting_heart_rate.statistics` → `avg`, `max`, … | same as heart rate |
| Blood pressure | `com.huawei.instantaneous.blood_pressure` → `systolic_pressure`, `diastolic_pressure`, `sphygmus` (pulse) | `com.huawei.continuous.body.blood_pressure.statistics` → `systolic_pressure_avg/max/min/last`, `diastolic_pressure_avg/max/…` | `https://www.huawei.com/healthkit/bloodpressure.read` |
| SpO2 | `com.huawei.instantaneous.spo2` → `saturation` | `com.huawei.continuous.spo2.statistics` → `saturation_avg/max/min/last` | `https://www.huawei.com/healthkit/oxygensaturation.read` |
| Respiration rate | `com.huawei.instantaneous.breathe_rate` → `breatheRate` | `com.huawei.continuous.breathe_rate.statistics` → `avgBreatheRate`, `minBreatheRate`, `maxBreatheRate` | `https://www.huawei.com/healthkit/pulmonary.read` |
| Body temperature | `com.huawei.instantaneous.body.temperature` → `temperature` | `com.huawei.continuous.body.temperature.statistics` → `avg`, `max`, `min`, `last` | `https://www.huawei.com/healthkit/bodytemperature.read` |
| Steps | `com.huawei.continuous.steps.delta` → `steps_delta` | `com.huawei.continuous.steps.total` → `steps` | `https://www.huawei.com/healthkit/step.read` |

## Limits to know about
- **Respiration rate has no individual readings.** Huawei's page says detailed respiratory-rate data "is not open". Only the daily statistics are available, "via sleep records", from "selected watches". So respiration needs a watch that measures it during sleep. The CLI asks for the daily statistics only.
- **Which types Huawei accepts in a daily request isn't documented per type.** The CLI asks for one type at a time, so if a type is refused (for example respiration on a watch that doesn't support it), the others still come through. Each refusal is reported as a warning.
- **The patient must also allow access inside the Huawei Health app.** See [Open Authorization in Huawei Health](https://developer.huawei.com/consumer/en/doc/HMSCore-Guides/server-app-auth-example-0000001071757151). The CLI reports `x-health-app-privacy: 2` as a plain-language error.
- **AYO needs its own Huawei app approved for Health Kit**, with these scopes requested in the HUAWEI Developers console (Health data → …), before any of this works with real accounts.

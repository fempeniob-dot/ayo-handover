# ayo-vitals

A small command-line tool that reads a patient's smartwatch readings from **Huawei Health Kit** and writes an
AYO readings file (`ayo-vitals/1`). The patient (or the clinic, with the patient's consent) imports that file in
the AYO app: **Profile → Connected devices → Import readings**.

Readings come from a consumer watch. AYO labels them that way everywhere and never uses them as clinical measurements.

## Requirements
- Node 18 or newer. No other dependencies.
- For real Huawei data: an app registered in the Huawei developer console with Health Kit turned on and the
  heart rate, blood oxygen and steps scopes **approved** (heart rate and blood oxygen are reviewed by hand).

## Commands
```bash
node ayo-vitals.mjs demo --days 7 --out watch.json      # labelled demo data, no account needed
node ayo-vitals.mjs check watch.json                    # validate and print a table
node ayo-vitals.mjs login                               # opens Huawei sign-in, patient approves access
node ayo-vitals.mjs pull --days 7 --out watch.json      # real readings from Huawei Health Kit
node ayo-vitals.mjs logout                              # deletes the saved token
```

Settings for Huawei go in environment variables, not flags:

| Variable | Meaning |
|---|---|
| `HUAWEI_CLIENT_ID`, `HUAWEI_CLIENT_SECRET` | From your app in the Huawei developer console |
| `HUAWEI_REDIRECT_URI` | Default `http://localhost:8765/callback`; must match the console |
| `HUAWEI_SCOPES` | Overrides the default scopes if your approved scope names differ |

The token is stored in `~/.ayo-vitals/token.json`, readable only by your user, and refreshed automatically.

## What the file holds
One line per day: estimated resting heart rate, average and highest heart rate, average and lowest blood oxygen,
and total steps. The app rejects impossible values (for example blood oxygen above 100%).

## Not verified yet
The tool is tested end to end against a fake Huawei server (`node test.mjs`, 14 checks). It has **not** been run
against the real Huawei service, because that needs AYO's own approved Huawei developer account. Before using it
with patients, confirm in the Huawei console:
- the exact scope names (defaults are `https://www.huawei.com/healthkit/step.read`, `.../heartrate.read`, `.../oxygensaturation.read`)
- the data type names (`com.huawei.continuous.steps.delta`, `com.huawei.instantaneous.heart_rate`, `com.huawei.instantaneous.spo2`)

## Where this goes next
For patients, a terminal is not the end product. The same steps (sign in, pull, summarise) should run on an AYO
server on a schedule, with a **Connect Huawei watch** button in the app, so patients never see a file.
This tool is the tested core of that job, and it's useful for clinics and for development right now.

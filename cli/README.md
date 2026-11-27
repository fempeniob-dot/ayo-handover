# ayo-vitals

Makes readings files (`ayo-vitals/1`) that patients import into the AYO app: **Profile → Connected devices → Import readings file**.

**What it carries:**
- Blood pressure
- Heart rate and resting heart rate
- Respiration (breathing) rate
- SpO2
- Temperature
- Steps

Needs Node.js 18.17 or newer. It uses no other packages, except an optional one for Bluetooth.

```bash
cd cli
node bin/ayo-vitals.js --help       # or: npm link, then ayo-vitals --help
```

## Commands
| Command | What it does |
|---|---|
| `ayo-vitals demo [--days 14] [--scenario steady\|high-bp\|low-spo2\|fast-breathing] [-o file]` | Demo file, clearly labelled as demo data |
| `ayo-vitals template csv` | Prints a CSV template |
| `ayo-vitals convert <file> --from csv\|huawei-export [--device "Omron M2"] [-o file]` | Converts a CSV or a Huawei Health export |
| `ayo-vitals huawei login` / `pull [--days 14] [-o file]` / `status` / `logout` | Reads from Huawei Health Kit |
| `ayo-vitals ble read --type bp\|hr\|spo2\|temp [-o file]` | Takes one reading from a Bluetooth device near the computer |
| `ayo-vitals validate <file>` / `show <file>` | Checks a file / prints it as a table |

Every file is checked against the app's rules before it's written. If the app would refuse it, the CLI exits with an error instead.

**Time zone:** dates are grouped into days in Asia/Manila. Change it with `--tz`.

## Sources
### CSV
Run `ayo-vitals template csv` to get the template. Column names from other apps also work, for example:
- `Systolic` and `Diastolic`
- `Pulse`
- `Respiratory Rate`
- `Temperature F`

Semicolon-separated files work too. Times without a time zone are read as Manila time.

### Huawei Health Kit
See [docs/huawei-health-kit.md](docs/huawei-health-kit.md) for the endpoints, fields and scopes, checked against Huawei's official docs.

**Before it works with real accounts, AYO needs:**
1. A Huawei developer app approved for Health Kit, with these read scopes:
   - heart rate
   - blood pressure
   - SpO2
   - pulmonary (respiration)
   - body temperature
   - steps
2. `http://127.0.0.1:8765/callback` registered as a redirect URI. Change the port with `AYO_VITALS_PORT`.
3. `HUAWEI_CLIENT_ID` and `HUAWEI_CLIENT_SECRET` set in the environment. Never commit them.

**The patient must:**
- sign in with their HUAWEI ID (`ayo-vitals huawei login`)
- turn on HUAWEI Health Kit in the Huawei Health app

**What to know:**
- The sign-in is saved in `~/.config/ayo-vitals/huawei-token.json`, readable only by the current user. `huawei logout` deletes it.
- **Huawei only provides respiration as daily statistics**, from sleep records, on selected watches. There are no individual respiration readings.

### Huawei Health export (provisional)
The reader looks for Health Kit-style sample points anywhere in the JSON. It hasn't been checked against a real export yet. If a real file doesn't convert, send one with personal details removed.

### Bluetooth
```bash
npm install                 # installs the optional @abandonware/noble
ayo-vitals ble read --type bp -o reading.json
```
- It supports standard Bluetooth blood pressure monitors, heart rate monitors, pulse oximeters and thermometers.
- Standard Bluetooth health devices have **no respiration measurement**.
- It needs Bluetooth permission on the computer (macOS: allow the terminal; Linux: BlueZ).

## The file format
```json
{
  "format": "ayo-vitals/1",
  "source": "huawei | huawei-export | csv | bluetooth | demo",
  "device": "Huawei Watch D2",
  "demo": false,
  "days": [{ "day": "2026-11-20", "restingHr": 68, "avgHr": 79, "maxHr": 121, "spo2Avg": 96, "spo2Min": 93,
             "bpCount": 2, "bpSysAvg": 128, "bpDiaAvg": 82, "bpSysMax": 134, "bpDiaMax": 86,
             "rrAvg": 15, "rrMin": 12, "rrMax": 19, "tempCAvg": 36.6, "steps": 4200 }],
  "readings": [{ "at": "2026-11-20T07:30:00.000Z", "sys": 128, "dia": 82, "hr": 72, "spo2": 97, "rr": 16, "tempC": 36.6,
                 "source": "csv", "device": "Omron M2" }]
}
```
- Every field except `day` and `at` is optional.
- At most 120 days and 2000 readings per file.
- `days` and `readings` are both optional, but a file needs at least one of them.
- **Value limits** live in `src/format.js` and must match the app. `test/parity.test.js` checks this.
- **Older app versions ignore fields they don't know**, so files with respiration still import there.

<div align="center">

<img src="public/incorpvista-mark.svg" width="72" alt="IncorpVista monogram" />

# IncorpVista

**Corporate Identity & Registry Intelligence**

Check Indian CINs, LLPINs and FCRNs in bulk, see the reason for every result, and match them against a company-data snapshot.

[**Live application**](https://filesure-ten.vercel.app) · [**Repository**](https://github.com/Sanjay-jat/filesure) · [**API**](#api) · [**Limitations**](#coverage-and-limitations)

</div>

![IncorpVista results table, with format results beside dataset records](docs/screenshots/results.png)

## Why it exists

Chartered accountants, lawyers and business owners often work with long lists of registration numbers. A mistyped character is easy to miss, and checking one number at a time is slow.

IncorpVista takes the whole list and answers two separate questions for each line:

1. **Is this identifier correctly structured?** Decided in the browser, with a specific reason.
2. **Is it in our data?** Decided by an exact match against a snapshot of Rajasthan and Delhi records.

The two answers are never merged. A correctly structured identifier can be missing from the data.

## Features

- **Bulk checking** of up to 10,000 lines, one identifier per line.
- **Reasons in the row**, not hidden behind a click: wrong length, wrong character and its position, future year, unrecognised code.
- **Suggestions, never silent fixes.** A missing hyphen or an `O` typed for `0` is offered as a correction that you choose to apply.
- **Decoded details**: company type, state, year and listing indicator from a CIN.
- **Dataset match**: name and recorded status, shown under its own heading.
- **Working with large results**: filters, search, sorting, pagination and duplicate marking.
- **CSV export** with spreadsheet-formula escaping.
- **Failure-tolerant**: if lookup fails, format results stay and lookup can be retried.

## Screenshots

| Checker | About and disclosures |
|---|---|
| ![Bulk input screen](docs/screenshots/checker.png) | ![About page with dataset coverage and limits](docs/screenshots/about.png) |

## Supported identifiers

| Type | Shape | Example | Read from the identifier |
|---|---|---|---|
| CIN | 21 characters | `U46494DL2006PTC155122` | Listing, industry code, RoC/state, year, ownership type, registration number |
| LLPIN | `AAA-1234` | `AAA-0001` | That it is an LLP. State and year are not encoded |
| FCRN | `F` + 5 digits | `F00003` | That it is a foreign-company number |

> FCRN support is based on the shape observed in the dataset. It is not an officially verified MCA rule. FLLPIN is not supported.

### Anatomy of a CIN

```text
U      46494     DL       2006    PTC         155122
│      │         │        │       │           └─ registration number
│      │         │        │       └───────────── ownership type
│      │         │        └───────────────────── year of incorporation
│      │         └────────────────────────────── RoC / state code
│      └──────────────────────────────────────── industry code
└─────────────────────────────────────────────── listed (L) or unlisted (U)
```

## Format result and dataset lookup

| Format result | Meaning |
|---|---|
| **Valid** | The structure is correct |
| **Check** | The structure is correct, but an RoC or ownership code is not recognised |
| **Invalid** | The structure is wrong; the reason is shown |
| **Not processed** | The line is longer than 200 characters |

| Lookup result | Meaning |
|---|---|
| **Name shown** | Exact match in the snapshot |
| **Not found in current dataset** | No match. This says nothing about whether the company exists |
| **Lookup unavailable** | The request failed; retry |
| **Not looked up** | The input is not eligible for lookup |

Valid and Check identifiers are looked up. A few source records are not valid identifiers (the year `9999`, and three malformed CINs). These stay **Invalid** and are still reported if they match exactly.

**Neither result is official verification.** Confirm anything important on the [MCA portal](https://www.mca.gov.in/content/mca/global/en/home.html).

## Coverage and limitations

| Records | Count |
|---|---:|
| Companies | 564,508 |
| LLPs | 73,841 |
| Foreign companies | 2,029 |
| **Total** | **640,378** |

- Records cover **Rajasthan and Delhi** only. Format checking does not depend on this.
- The latest registration date in the data is **5 August 2026**. The download date is **unknown**.
- Recorded statuses are historical snapshot values and may have changed.
- RoC codes can change, so an older form of a CIN may not match.
- Some newer RoC codes have weak evidence and show **Check**.
- Each check is limited to 10,000 lines, 1,000,000 characters, and 200 characters per line.
- The API has no authentication or application-level rate limit.
- Coverage figures on the About page are fixed text and need updating when the data changes.

## Architecture

```mermaid
flowchart LR
    subgraph Browser
        I[Pasted identifiers] --> V[Validation engine<br/>src/]
        V --> T[Results table and CSV]
    end
    V -- "POST /api/lookup<br/>batches of 2,000" --> F[Vercel function<br/>api/lookup.ts]
    F --> S[(256 gzipped shards<br/>and manifest)]
    F -- matched records only --> T
    C[Source CSVs<br/>not committed] -. npm run build:data .-> S
```

**Design decisions**

- **Validation runs in the browser**, so format results need no server.
- **No database.** The data is read-only and looked up by exact ID. A hash of each ID picks one of 256 shards, and the function caches the shards it has opened.
- **Minimal payload.** Addresses and capital figures are not included in the shards.
- **One set of rules.** The interface calls the tested engine and does not re-implement it.

## Technology

| Area | Choice |
|---|---|
| Interface | React 19, custom CSS, self-hosted fonts |
| Language | TypeScript 7 |
| Build | Vite 8 |
| API | Vercel serverless function |
| Data | Gzipped JSON shards |
| Testing | Vitest 5, Testing Library, jsdom |

## Project structure

```text
api/lookup.ts        Lookup endpoint
frontend/            React application (components, state, styles)
src/                 Validation, decoding, batching, lookup client, CSV
scripts/             Data build and verification
data/manifest.json   Record counts and source checksums
data/shards/         256 generated shards
tests/               Unit, API and interface tests
public/              Logo and static assets
docs/screenshots/    README images
vercel.json          Build and function configuration
```

## Getting started

Requires **Node.js 22**. No environment variables are needed.

```bash
git clone https://github.com/Sanjay-jat/filesure.git
cd filesure
npm ci
npm run dev
```

Open the address that Vite prints (by default `http://localhost:5173`).

> **Development proxy:** `npm run dev` forwards `/api` to the deployed application, so identifiers you check locally are sent to the live API. In production the interface calls `/api/lookup` on its own origin. `npm run preview` serves only the static build, without the lookup function.

### Commands

| Command | What it does |
|---|---|
| `npm run dev` | Start the development server |
| `npm run build` | Typecheck, then build into `dist/` |
| `npm run preview` | Serve the static build |
| `npm test` | Run all tests |
| `npm run coverage` | Run tests with coverage |
| `npm run typecheck` | Check types |
| `npm run build:data` | Rebuild shards from CSVs in `data/raw/` |
| `npm run verify:data` | Check built records against the lookup function |

### Rebuilding the data

The source CSVs are not in the repository. Place them in `data/raw/` with these columns, then run `build:data` and `verify:data`:

`CIN`, `CompanyName`, `CompanyStatus`, `CompanyRegistrationdate_date`, `CompanyClass`, `CompanySubCategory`, `Listingstatus`, `CompanyStateCode`

The `CIN` column holds CINs, LLPINs and FCRNs. The build stops on duplicate IDs or missing columns.

## API

`POST /api/lookup` returns records for exact matches. It does not validate, search by name or list records.

```bash
curl -X POST https://filesure-ten.vercel.app/api/lookup \
  -H "content-type: application/json" \
  -d '{"ids":["U46494DL2006PTC155122","U74999UR2020PTC011234"]}'
```

```json
{
  "snapshot": { "latestRegistration": "2026-08-05", "downloadDate": null },
  "records": {
    "U46494DL2006PTC155122": {
      "name": "AMBERVISION TRADING PRIVATE LIMITED",
      "status": "Active",
      "incorporationDate": "2006-10-31",
      "placeholderDate": false,
      "companyClass": "Private",
      "subCategory": "Non-government company",
      "listing": "Unlisted",
      "state": "Delhi"
    }
  }
}
```

The second identifier is a **made-up test input**, so it is absent from `records`.

| Rule | Value |
|---|---|
| `ids` | 1 to 2,000 strings, uppercase, already normalised |
| Accepted shapes | CIN-like (21 characters starting `L` or `U`), `AAA-1234`, `F12345` |
| Maximum body | 100,000 characters |
| Errors | `400` bad input, `413` body too large, `500` lookup unavailable |
| Caching | `Cache-Control: no-store` |

## Testing

**134 tests in 6 files** cover validation rules, FCRNs, the data build, the API, the lookup client and the interface. Interface tests run against the real function and built data.

```bash
npm test
npm run build
```

## Deployment

1. Import the repository into Vercel.
2. Keep the repository root as the project root. Use Node.js 22.
3. Deploy. `vercel.json` sets the Vite framework, `npm run build`, the `dist` output, and bundles the manifest and shards with the function.

## Security and data handling

- Identifiers eligible for lookup are **sent to the server**. The function code does not log them; hosting-platform logs are outside its control.
- Lookup uses `POST`, so identifiers do not appear in URLs.
- The API accepts only known identifier shapes and returns only exact matches.
- Pasted text is rendered as text, never as HTML.
- CSV cells that could run as spreadsheet formulas are neutralised.

## Possible next steps

- Add more states, with a recorded download date for each snapshot.
- Confirm the remaining RoC and ownership codes from stronger sources.
- Read coverage figures from the manifest instead of fixed text.
- Add rate limiting to the lookup endpoint.
- Test on Safari, Firefox, physical phones and screen readers.

## Developer

Built by **Sanjay** ([@Sanjay-jat](https://github.com/Sanjay-jat)).

Google Stitch provided design references. Claude assisted with implementation, followed by refinement with GitHub Copilot.

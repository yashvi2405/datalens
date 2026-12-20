# DataLens

Upload a CSV file and get a report on the quality of its data: what is missing, what is inconsistent, what is duplicated, and how each column is distributed.

## Contents

- [Features](#features)
- [Technologies used](#technologies-used)
- [Architecture](#architecture)
- [Setup and installation](#setup-and-installation)
- [Running the app and tests](#running-the-app-and-tests)
- [Screenshots](#screenshots)
- [AI development experience](#ai-development-experience)
- [Code0 tasks](#code0-tasks)
- [Known limitations](#known-limitations)

## Features

- **Upload** a CSV file of up to 5 MB, by choosing it or dropping it on the page.
- **Report summary:** row, column, duplicate row and malformed row counts. A malformed row has the wrong number of values or broken quotes, and is left out of everything else.
- **Column details:** detected type (number, date or text), missing, inconsistent and unique values. Number columns also get min, max, mean and median.
- **Charts:** a histogram for number columns, and the 10 most common values for date and text columns.
- **Sample rows:** the first 20 valid rows of the file.
- **Saved reports:** list, open and delete reports, with the average, lowest and highest score.
- **Downloads:** the full report as JSON, or the column details as CSV.

### How it decides

- **Missing:** a cell that is empty, `NA`, `N/A`, `null` or `NaN`, in any letter case.
- **Type:** a column is a number column if at least 90% of its non-missing values are numbers. Otherwise it is a date column if at least 90% are dates. Otherwise it is text.
- **Inconsistent:** a value in a number or date column that doesn't match the column's type.
- **Quality score:** from 0 to 100. Missing cells and duplicate rows each lower it by half their percentage:

```
score = 100 - 0.5 * (% of cells missing) - 0.5 * (% of rows duplicated)
```

For example, `samples/messy.csv` has 5% of cells missing and 10% of rows duplicated: 100 - 2.5 - 5 = **92.5**.

## Technologies used

| Part | Technologies |
|---|---|
| Backend | Node.js, Express, MongoDB with Mongoose, Multer (uploads), csv-parse, cors, dotenv |
| Frontend | React, Vite, React Router, axios, Recharts |
| Testing | Jest, Supertest, mongodb-memory-server |

## Architecture

```
datalens/
├─ backend/
│  ├─ src/
│  │  ├─ server.js        Connects to MongoDB and starts listening
│  │  ├─ app.js           Express app: middleware and routes
│  │  ├─ config/          Database connection
│  │  ├─ routes/          Which URL calls which controller
│  │  ├─ controllers/     Handle requests and responses
│  │  ├─ middleware/      Upload checks, error handling
│  │  ├─ services/
│  │  │  ├─ csvReader.js  Streams the CSV file from disk
│  │  │  ├─ profiler.js   All the calculations
│  │  │  └─ exporter.js   Report to JSON or CSV text
│  │  ├─ models/          Report schema
│  │  └─ utils/           Error class with a status code
│  ├─ tests/
│  └─ uploads/tmp/        Uploaded files, deleted after processing
├─ frontend/
│  └─ src/
│     ├─ pages/           Upload, reports list, report detail
│     ├─ components/      Tables, chart, score, error box, drop zone
│     ├─ api/             Every call to the backend
│     └─ utils/           Number and column name formatting
├─ samples/               Example CSV files
└─ docs/                  AI usage log and screenshots
```

The calculations in `profiler.js` don't use the database or the web request, so they can be tested on their own.

### What happens during an upload

1. The upload page checks the file's extension and size, then sends it to `POST /api/reports`.
2. `upload.js` checks the type, size and file name length again, before anything is saved, then saves the file to `uploads/tmp`.
3. `csvReader.js` streams the file from disk through csv-parse and counts malformed rows.
4. `profiler.js` works out the types, statistics, duplicates and score.
5. The controller saves the report to MongoDB and deletes the uploaded file, even if something failed. Only the report is kept, not the whole file.
6. The API returns the report, and the browser opens its page.

If anything goes wrong, `errorHandler.js` sends the error. Unexpected errors are logged on the server, and the user sees only a general message.

### API

| Method | Route | Purpose | Errors |
|---|---|---|---|
| GET | `/api/health` | Check that the API is running | |
| POST | `/api/reports` | Upload a CSV in the form field `file`; returns the report with status 201 | 400, 413, 415 |
| GET | `/api/reports` | List reports, newest first | |
| GET | `/api/reports/stats` | Number of reports; average, lowest and highest score | |
| GET | `/api/reports/:id` | Get one report | 400, 404 |
| DELETE | `/api/reports/:id` | Delete a report | 400, 404 |
| GET | `/api/reports/:id/export?format=json` | Download as JSON (or `format=csv`) | 400, 404 |

- **400:** bad request, such as an empty file or an invalid id
- **404:** report not found
- **413:** file too large
- **415:** not a CSV file
- **500:** unexpected server error, possible on any route that uses the database

Errors look like this: `{ "message": "Report not found" }`

## Setup and installation

You need:

- [Node.js](https://nodejs.org) 20.19+ or 22.12+ (Vite needs one of these). Tested with Node 23.6.1.
- [MongoDB](https://www.mongodb.com/docs/manual/installation/), running on your computer or hosted on MongoDB Atlas

1. Get the code and install both parts:

   ```
   git clone https://github.com/yashvi2405/datalens.git
   cd datalens/backend
   npm install
   cd ../frontend
   npm install
   cd ..
   ```

2. Create your settings file (in Windows, use PowerShell):

   ```
   cp backend/.env.example backend/.env
   ```

3. Open `backend/.env` and set `MONGO_URI`:

   | Variable | Meaning | Example |
   |---|---|---|
   | `PORT` | Port for the API | `5000` |
   | `MONGO_URI` | MongoDB address | `mongodb://127.0.0.1:27017/datalens` |
   | `MAX_UPLOAD_MB` | Largest upload the API accepts, in MB | `5` |

   Keep `PORT=5000`, because the frontend sends its API calls there (set in `frontend/vite.config.js`). The upload page has its own 5 MB check in `UploadPage.jsx`, so change both to change the limit.

`.env` is ignored by Git. Never commit it.

## Running the app and tests

Start the backend and the frontend in two terminals, from the `datalens` folder:

```
npm --prefix backend run dev
```

```
npm --prefix frontend run dev
```

Then open http://localhost:5173 and upload a file from `samples/`:

- `clean.csv` has no problems and scores 100.
- `messy.csv` has missing values, mixed types, duplicates and a malformed row, and scores 92.5.

To run the backend tests:

```
npm --prefix backend test
```

There are 137 tests in 3 suites, covering the calculations, the exports and every API route. They use a temporary in-memory MongoDB, never the one in your `.env`.

Measured from a clean clone on Windows (Node 23.6.1), after `npm ci` in both folders:

| Run | Result | Time |
|---|---|---|
| `npm test`, first run | 3 suites, 137 tests passed | 317 s: it downloads MongoDB 8.3.16 (a 925 MB zip, of which only the 86 MB `mongod` program is kept) |
| `npm test`, later runs | 3 suites, 137 tests passed | about 9 to 15 s |
| `npm run build` in `frontend/` | Built, with one warning: the JavaScript bundle is 731 kB (220 kB gzipped), over Vite's 500 kB advice, mostly because of Recharts | under 1 s |

The download time depends on your connection.

The frontend has no automated tests. `npm --prefix frontend run build` checks that it builds (see above), and I tested the API endpoints and the main frontend flows by hand. The built files need a web server that also forwards `/api` to the backend; only the development setup does that here.

## Screenshots

**Upload page**

![Upload page with a box for dropping a CSV file](docs/screenshots/upload.png)

**Reports list**

![List of two reports with summary statistics above it](docs/screenshots/reports.png)

**Report for `messy.csv`**

![Report showing a score of 92.5 and a table of column details](docs/screenshots/messy.png)

**Distribution of the `amount` column**

![Histogram of the amount column, with a count on each bar](docs/screenshots/messy_chart.png)

## AI development experience

I built DataLens with AI help, using Claude Code through the [Code0](https://marketplace.visualstudio.com/items?itemName=frigga.code0) extension for VS Code. That covers the backend features, the whole frontend, the end-to-end check and this README. I worked in small steps: Code0 wrote a plan, I approved it, and it then wrote the code and tests.

- **Where it helped:** writing the profiler, the exporter and their tests, and finding edge cases, such as IDs like `Item-1` being read as dates.
- **What went wrong:** the first run of the API tests had 18 failures, because Jest blocked something the MongoDB driver needs. Once they ran, the tests also showed that an upload was answered before its temporary file was deleted. Both are fixed.
- **What I changed:** the first version of the CSV export left a risk open, where text starting with `=` could run as a formula in Excel. I asked for it to be fixed. I also set the visual style (simple, light, one blue accent, green/amber/red scores), and pointed out that the chart's labels and hover text didn't match, which was then fixed.
- **How I checked the work:** I ran the backend tests myself (137 passing), tested the API endpoints and the main frontend flows by hand, uploaded both sample files and compared the `amount` chart with the downloaded JSON.

## Code0 tasks

The full notes are in [docs/AI_USAGE_LOG.md](docs/AI_USAGE_LOG.md).

| # | Task | Result |
|---|---|---|
| 1 | Error handling and 404 responses (Step 2) | Unknown routes return a clear JSON error, and internal details stay on the server |
| 2 | CSV profiler and type detection (Step 3) | A CSV file becomes report data, with tests for the edge cases |
| 3 | JSON and CSV exporter (Step 4) | Reports can be exported, and formula-like text is made safe for Excel |
| 4 | Debugging the failing API tests (Step 5) | The cause was found and the tests pass, without changing what they expect |
| 5 | Report page and distribution chart (Step 12) | A report shows its summary, column details, a chart for each column, sample rows and downloads |

## Known limitations

- **5 MB limit:** larger files are refused.
- **Memory:** the file is streamed from disk, but its rows are kept in memory while the report is made. Finding duplicates also keeps a copy of every unique row.
- **No accounts:** anyone who can open the app can see and delete every report.
- **No correlations:** columns are looked at one at a time, not compared with each other.

### Known issues

Found by running the whole app with the files in `samples/` and with deliberately awkward CSV files.

#### Fixed

- **Very long numbers:** a number with hundreds of digits made the upload fail with a server error. Numbers beyond 1e300 are now left out of the statistics and chart.
- **Binary files renamed to `.csv`:** an image with a `.csv` name could cause a server error. A file whose header row contains null characters is now refused with "The file has no readable header row".

#### Remaining

- **Commas only:** a file separated by semicolons is read as one text column.
- **UTF-8 or UTF-16 text only:** in other encodings, accented letters show as `�`.
- **Loose date check:** JavaScript's date parser accepts some values that are not dates, so a column of codes such as `Item-1` is reported as dates.
- **Unclosed quotes:** if a quote is never closed, the rest of the file is read as part of that row and counted as one malformed row.
- **Extremely wide files:** MongoDB limits a report to 16 MB. A file with 60,000 columns and 20 rows of text fails with a general server error, because the report goes over that limit. The same 60,000 columns with one short row work, and so do 5,000 or 20,000 columns with 20 rows.
- **Average score rounding:** MongoDB rounds an exact half to the nearest even digit, so an average of 96.25 shows as 96.2.

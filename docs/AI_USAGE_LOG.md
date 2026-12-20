# AI Usage Log

Filled in by me (the developer) from what I actually did and verified. 3 to 5 Code0 activities.

## Activity 1: Step 2, Error handling and 404

- **Tool used:** Claude Code via Code0
- **Task (my words):** Continue with Step 2: fill in `AppError.js` and `errorHandler.js`, and register both handlers at the end of `app.js`, so an unknown route like `GET /api/nope` returns a 404 with a JSON message.
- **How it helped:** It wrote the `AppError` class and the `notFound` and `errorHandler` functions, and ran HTTP checks on the 200, 400, 404 and 500 responses.
- **What I verified myself:** I ran `curl.exe -i http://localhost:5000/api/nope`. Result: `HTTP/1.1 404 Not Found` with `{"message":"Route not found: GET /api/nope"}`.
- **What I changed or rejected:** Nothing in the code.
- **Final outcome:** Unknown routes return 404 JSON. Unexpected errors return a generic 500, and the real error is only logged on the server. Committed as `feat(backend): add AppError, central error handler, and 404 handler`.
- **What I can explain now:** `notFound` and `errorHandler` are registered last because Express runs middleware in order. Express recognises `errorHandler` as an error handler by its four parameters. An `AppError` sends its own status code; anything else becomes a generic 500, so internal details never reach the client.

---

## Activity 2: Step 3, CSV profiler and type detection

- **Tool used:** Claude Code via Code0
- **Task (my words):** Build the profiler from the Step 3 plan, which I approved in Code0.
- **How it helped:** It wrote the profiling rules, the streaming CSV reader and their tests. It also pointed out edge cases: `Date.parse` accepts IDs such as `Item-1` as dates, and the parser can report one broken row more than once.
- **What I verified myself:** I ran `npm test` in `backend/` after Step 4, which includes the profiler tests. Result: 2 test suites passed, 93 tests passed (the same run as Activity 3: 74 profiler tests plus 19 exporter tests).
- **What I changed or rejected:** Nothing in the profiler code.
- **Final outcome:** A CSV file can be turned into report data. Committed as `feat(backend): add CSV profiler service and tests`.
- **What I can explain now:**
  - **Choosing a type:** DataLens ignores missing cells (blank, `NA`, `N/A`, `null`, `NaN`), then checks each remaining value. It is a number if it looks like `120` or `-3.5`; a date if it has a digit plus `-` or `/` and JavaScript can parse it; otherwise text. If at least 90% of values are numbers, the column is a number column; otherwise, if at least 90% are dates, it is a date column; otherwise it is text.
  - **Example:** in `messy.csv`, `amount` has 18 non-missing values and 17 are numbers (94%), so it is a number column. `free` is counted as 1 inconsistent value and left out of the min, max, mean, median and histogram, but it still counts as a unique value. `rating` is only 84% numbers because of `good`, `bad` and `ok`, so it becomes text.

---

## Activity 3: Step 4, JSON and CSV exporter

- **Tool used:** Claude Code via Code0
- **Task (my words):** Convert a report into a CSV or JSON string, and add new tests to check it.
- **How it helped:** It wrote the exporter and its tests, and warned that a column name starting with `=` could run as a formula in Excel.
- **What I verified myself:** I ran `npm test` in `backend/`. Result: 2 test suites passed, 93 tests passed.
- **What I changed or rejected:** The first version left the `=` problem as a known limitation. I asked for it to be fixed before committing.
- **Final outcome:** Reports can be exported as JSON or CSV strings, and text that Excel would treat as a formula is made safe in the CSV. Committed as `feat(backend): add JSON and CSV report exporter with tests`.
- **What I can explain now:**
  - **Commas:** a comma separates columns in a CSV, so `Goa, India` without quotes is read as two values. The exporter wraps any value with a comma, quote or newline in double quotes, and doubles any inner quotes, so it stays one cell.
  - **Formulas:** Excel and Google Sheets can treat text starting with `=`, `+`, `-` or `@` as a formula, so a malicious CSV could put one in a column name. This is called CSV injection. The exporter puts a `'` in front of such text so it shows as plain text, but leaves real numbers like `-1.5` alone.

---

## Activity 4: Step 5, Debugging the failing API tests

- **Tool used:** Claude Code via Code0
- **Task (my words):** Find out why testing was not happening.
- **How it helped:** It traced the failure to its cause. Jest blocks the `import()` that the MongoDB driver uses to load `os`, so the driver sent an incomplete handshake and MongoDB refused the connection. It passed `os` to the driver in the test setup. Once the tests could run, they also showed that a successful upload sent its response before the temporary file was deleted, and it fixed that in the controller.
- **What I verified myself:** I ran `npm test` in `backend/` before the fix, at Step 5, when the first 18 API tests were written with the upload endpoint: 18 failed, 93 passed, 111 total. I ran it again later, after Step 8 (which added the last API tests): 3 test suites passed, 135 tests passed.
- **What I changed or rejected:** Nothing. Code0 made both fixes (the Jest setup, and sending the upload response only after the temporary file is deleted), and I accepted them.
- **Final outcome:** The API tests run and pass. No test's expected result was changed to fix this failure.
- **What I can explain now:** The 18 failures came from the Jest setup, not the server: Jest blocked a module the MongoDB driver loads, so the driver could not connect. Separately, the tests showed the upload response was sent before its temporary file was deleted, which is fixed in the controller.

---

## Activity 5: Step 12, Report page and distribution chart

- **Tool used:** Claude Code via Code0
- **Task (my words):** Build the report detail page from the Step 12 plan, which I approved in Code0.
- **How it helped:** It wrote the page and its components: summary cards, columns table, distribution chart, sample rows and download links. Looking at screenshots of its own work, it found and fixed bars that used only about half the chart's height.
- **What I verified myself:** I uploaded `samples/clean.csv` and `samples/messy.csv` and looked at their reports. The scores were 100 and 92.5. I also downloaded the report as JSON and compared the `amount` column's distribution with the chart: the ranges and counts matched. Later, on the final code, I ran `npm test` in `backend/` and all 137 tests passed. That is 2 more than the 135 at Step 8, because the end-to-end check in Step 13 added a profiler test for very large numbers and an API test for a binary file renamed to `.csv`. My screenshots are in `docs/screenshots/`.
- **What I changed or rejected:** I set the visual style for the page. I also pointed out that the chart's labels and hover text were rounded differently, and had that fixed.
- **Final outcome:** Every saved report can be opened, viewed and downloaded. Committed as `feat(frontend): add report detail page with chart and downloads`.
- **What I can explain now:**
  - **Where the numbers come from:** the chart does no maths itself. The backend's `profiler.js` already stores each column's `distribution`: for a number column, 10 equal-width bins from min to max (`{ binStart, binEnd, count }`); for a date or text column, the 10 most common values (`{ value, count }`).
  - **Choosing the chart:** `DistributionChart` checks the column's type. Number columns get upright bars labelled with ranges like `35 to 81.5`; date and text columns get sideways bars labelled with the value, so long text fits.
  - **Example:** `amount` in `messy.csv` goes from 35 to 500, so each bin is (500 − 35) / 10 = 46.5 wide, and the first bar is 35 to 81.5.

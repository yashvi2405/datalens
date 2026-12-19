# AI Usage Log

Filled in by me (the developer) from what I actually did and verified. 3 to 5 Code0 activities.

## Activity 1: Step 2, Error handling and 404

- **Tool used:** Claude Code via Code0
- **Task (my words):** Continue with Step 2: fill in `AppError.js` and `errorHandler.js`, and register both handlers at the end of `app.js`, so an unknown route like `GET /api/nope` returns a 404 with a JSON message.
- **How it helped:** It wrote the `AppError` class and the `notFound` and `errorHandler` functions, and ran HTTP checks on the 200, 400, 404 and 500 responses.
- **Verification:** Acceptance check from the build plan: an unknown route returns the standard error JSON with 404. Code0 ran this check over HTTP: `GET /api/nope` returned 404 with `{"message":"Route not found: GET /api/nope"}`, and `GET /api/health` still returned 200.
- **Final outcome:** Unknown routes return 404 JSON. Unexpected errors return a generic 500, and the real error is only logged on the server. Committed as `feat(backend): add AppError, central error handler, and 404 handler`.
- **Key points to explain:** `notFound` and `errorHandler` are registered last because Express runs middleware in order. Express recognises `errorHandler` as an error handler by its four parameters. An `AppError` sends its own status code; anything else becomes a generic 500, so internal details never reach the client.

---

## Activity 2: Step 3, CSV profiler and type detection

- **Tool used:** Claude Code via Code0
- **Task (my words):** Build the profiler from the Step 3 plan, which I approved in Code0.
- **How it helped:** It wrote the profiling rules, the streaming CSV reader and their tests. It also pointed out edge cases: `Date.parse` accepts IDs such as `Item-1` as dates, and the parser can report one broken row more than once.
- **What I verified myself:** I ran `npm test` in `backend/` after Step 4, which includes the profiler tests. Result: 2 test suites passed, 93 tests passed.
- **Final outcome:** A CSV file can be turned into report data. Committed as `feat(backend): add CSV profiler service and tests`.
- **What I can explain now:** We use a CSV parser to read and check the CSV file.

---

## Activity 3: Step 4, JSON and CSV exporter

- **Tool used:** Claude Code via Code0
- **Task (my words):** Convert a report into a CSV or JSON string, and add new tests to check it.
- **How it helped:** It wrote the exporter and its tests, and warned that a column name starting with `=` could run as a formula in Excel.
- **What I verified myself:** I ran `npm test` in `backend/`. Result: 2 test suites passed, 93 tests passed.
- **What I changed:** The first version left the `=` problem as a known limitation. I asked for it to be fixed before committing.
- **Final outcome:** Reports can be exported as JSON or CSV strings, and text that Excel would treat as a formula is made safe in the CSV. Committed as `feat(backend): add JSON and CSV report exporter with tests`.
- **What I can explain now:** We convert a report into a CSV or JSON string, and the tests check the result.

---

## Activity 4: Step 5, Debugging the failing API tests

- **Tool used:** Claude Code via Code0
- **Task (my words):** Find out why testing was not happening.
- **How it helped:** It traced the failure to its cause. Jest blocks the `import()` that the MongoDB driver uses to load `os`, so the driver sent an incomplete handshake and MongoDB refused the connection. It passed `os` to the driver in the test setup. Once the tests could run, they also showed that a successful upload sent its response before the temporary file was deleted, and it fixed that in the controller.
- **What I verified myself:** I ran `npm test` in `backend/` before the fix: 18 failed, 93 passed, 111 total. I ran it again after Step 8: 3 test suites passed, 135 tests passed.
- **Final outcome:** The API tests run and pass. No test's expected result was changed to fix this failure.
- **Key points to explain:** The upload code was not the cause, because all 18 API tests failed together in the shared database setup. The problem only happened inside Jest, not on the real server.

---

## Activity 5: Step 12, Report page and distribution chart

- **Tool used:** Claude Code via Code0
- **Task (my words):** Build the report detail page from the Step 12 plan, which I approved in Code0.
- **How it helped:** It wrote the page and its components: summary cards, columns table, distribution chart, sample rows and download links. Looking at screenshots of its own work, it found and fixed bars that used only about half the chart's height.
- **What I verified myself:** I uploaded `samples/clean.csv` and `samples/messy.csv` and looked at their reports. The scores were 100 and 92.5. I also compared the chart with the downloaded JSON file, and everything looked fine. My screenshots are in `docs/screenshots/`.
- **Final outcome:** Every saved report can be opened, viewed and downloaded. Committed as `feat(frontend): add report detail page with chart and downloads`.

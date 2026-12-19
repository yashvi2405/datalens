# AI Usage Log

Filled in by me (the developer) from what I actually did and verified. 3 to 5 Code0 activities.

<!-- Copy this block once per activity. -->

## Activity N: Step X, <short title>

- **Tool used:** Code0 / Claude Code via Code0
- **Task (my words):**
- **How it helped:**
- **What I verified myself:** (command I ran and the result I saw)
- **What I changed or rejected:**
- **Final outcome:**
- **What I can explain now:**

---

## Activity 1: Step 2, Error handling and 404

- **Tool used:** Claude Code via Code0
- **Task (my words):** Continue with Step 2: fill in `AppError.js` and `errorHandler.js`, and register both handlers at the end of `app.js`, so an unknown route like `GET /api/nope` returns a 404 with a JSON message.
- **How it helped:** It wrote the `AppError` class and the `notFound` and `errorHandler` functions, and ran HTTP checks on the 200, 400, 404 and 500 responses.
- **Verification:** Acceptance check from the build plan: an unknown route returns the standard error JSON with 404. Code0 ran this check over HTTP: `GET /api/nope` returned 404 with `{"message":"Route not found: GET /api/nope"}`, and `GET /api/health` still returned 200.
- **Final outcome:** Unknown routes return 404 JSON. Unexpected errors return a generic 500, and the real error is only logged on the server. Committed as `feat(backend): add AppError, central error handler, and 404 handler`.
- **Key points to explain:** `notFound` and `errorHandler` are registered last because Express runs middleware in order. Express recognises `errorHandler` as an error handler by its four parameters. An `AppError` sends its own status code; anything else becomes a generic 500, so internal details never reach the client.

// server.js
// To-Do List API — Express, now backed by SQLite (tasks.db) instead of
// an in-memory array. Every endpoint behaves the same as before; only
// the storage layer changed. Restarting the server no longer wipes
// your tasks.

const express = require("express");
const cors = require("cors");
const swaggerUi = require("swagger-ui-express");
const openapiSpec = require("./openapi.json");
const db = require("./db");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

// Prepared statements — written once, reused on every request.
const stmts = {
  all: db.prepare("SELECT * FROM tasks"),
  byId: db.prepare("SELECT * FROM tasks WHERE id = ?"),
  insert: db.prepare("INSERT INTO tasks (title, done) VALUES (?, ?)"),
  updateTitle: db.prepare("UPDATE tasks SET title = ? WHERE id = ?"),
  updateDone: db.prepare("UPDATE tasks SET done = ? WHERE id = ?"),
  updateBoth: db.prepare("UPDATE tasks SET title = ?, done = ? WHERE id = ?"),
  remove: db.prepare("DELETE FROM tasks WHERE id = ?"),
};

// SQLite stores booleans as 0/1 — convert back to true/false for JSON.
const toTask = (row) => ({ id: row.id, title: row.title, done: Boolean(row.done) });

// ------------------------------------------------------------------
// Root and health endpoints
// ------------------------------------------------------------------

app.get("/", (req, res) => {
  res.json({
    name: "Task API",
    version: "1.0",
    endpoints: ["/tasks"],
  });
});

app.get("/health", (req, res) => {
  res.json({ status: "ok" });
});

// ------------------------------------------------------------------
// Read — now runs SQL instead of reading from an array
// ------------------------------------------------------------------

app.get("/tasks", (req, res) => {
  const rows = stmts.all.all();
  res.json(rows.map(toTask));
});

app.get("/tasks/:id", (req, res) => {
  const id = Number(req.params.id);
  const row = stmts.byId.get(id);
  if (!row) {
    return res.status(404).json({ error: "Task not found" });
  }
  res.json(toTask(row));
});

// ------------------------------------------------------------------
// Create — inserts a row instead of pushing into an array
// ------------------------------------------------------------------

app.post("/tasks", (req, res) => {
  const { title } = req.body || {};

  if (!title || typeof title !== "string" || !title.trim()) {
    return res.status(400).json({ error: "title is required" });
  }

  const result = stmts.insert.run(title.trim(), 0);
  const row = stmts.byId.get(result.lastInsertRowid);
  res.status(201).json(toTask(row));
});

// ------------------------------------------------------------------
// Update and delete — same behaviour, now backed by SQL
// ------------------------------------------------------------------

app.put("/tasks/:id", (req, res) => {
  const id = Number(req.params.id);
  const existing = stmts.byId.get(id);
  if (!existing) {
    return res.status(404).json({ error: "Task not found" });
  }

  const { title, done } = req.body || {};

  if (title === undefined && done === undefined) {
    return res.status(400).json({ error: "Provide title and/or done to update" });
  }
  if (title !== undefined && (typeof title !== "string" || !title.trim())) {
    return res.status(400).json({ error: "title must be a non-empty string" });
  }
  if (done !== undefined && typeof done !== "boolean") {
    return res.status(400).json({ error: "done must be a boolean" });
  }

  if (title !== undefined && done !== undefined) {
    stmts.updateBoth.run(title.trim(), done ? 1 : 0, id);
  } else if (title !== undefined) {
    stmts.updateTitle.run(title.trim(), id);
  } else {
    stmts.updateDone.run(done ? 1 : 0, id);
  }

  const updated = stmts.byId.get(id);
  res.json(toTask(updated));
});

app.delete("/tasks/:id", (req, res) => {
  const id = Number(req.params.id);
  const existing = stmts.byId.get(id);
  if (!existing) {
    return res.status(404).json({ error: "Task not found" });
  }
  stmts.remove.run(id);
  res.status(204).send();
});

// ------------------------------------------------------------------
// Swagger UI, served from a static openapi.json
// ------------------------------------------------------------------

app.use("/docs", swaggerUi.serve, swaggerUi.setup(openapiSpec));

app.listen(PORT, () => {
  console.log(`API running at http://localhost:${PORT}`);
  console.log(`Swagger UI at http://localhost:${PORT}/docs`);
  console.log(`Data stored in ${__dirname}/tasks.db`);
});

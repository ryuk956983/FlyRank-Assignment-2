// db.js
// Sets up the SQLite database. Runs once when the server starts:
//   1. opens (or creates) tasks.db
//   2. creates the tasks table if it doesn't exist yet
//   3. seeds 3 example tasks, but only if the table is currently empty
//
// After this file runs, server.js just imports `db` and runs queries
// against it — no more in-memory array.

const path = require("path");
const Database = require("better-sqlite3");

const dbPath = path.join(__dirname, "tasks.db");
const db = new Database(dbPath);

db.pragma("journal_mode = WAL");

db.exec(`
  CREATE TABLE IF NOT EXISTS tasks (
    id    INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    done  BOOLEAN NOT NULL DEFAULT 0
  )
`);

const { count } = db.prepare("SELECT COUNT(*) AS count FROM tasks").get();

if (count === 0) {
  const insert = db.prepare("INSERT INTO tasks (title, done) VALUES (?, ?)");
  insert.run("Buy milk", 0);
  insert.run("Walk the dog", 0);
  insert.run("Write to-do API", 1);
  console.log("Seeded tasks.db with 3 example tasks");
}

module.exports = db;

# Web Development — DAUST Fall 2026

# Lab 7 — Databases: Campus Events Keeps Its Data

In Lab 5, every event you added disappeared when the server restarted: the `events` array lived in memory. In this lab you keep the same Campus Events app and give it a **database**. You do it in two ways, as in Lecture 11: first with **SQL written in the routes**, then with an **ORM**.

This lab is **guided**: copy each piece of code, run it, and read the explanation that follows.

|Exercise|What you build|
|---|---|
|0|`lab7/`: a copy of Lab 5|
|1|SQL in the routes, through a driver (`better-sqlite3`)|
|2|The same API with an ORM (Drizzle)|
|3|A migration: add a "Going" column, a `PATCH` route, and a button in React|
|★|Stretch (optional)|

---

# What Changes, What Stays

Remember the six steps from Lab 5. Only **step ④** changes in this lab:

```text
 ① The user does something
 ② React calls fetch(...)            ──▶  ③ A route matches
                                            ④ The route checks the data and
                                               BEFORE: changes the events array
                                               NOW:    asks the DATABASE
 ⑤ React reads the answer            ◀──   status code + JSON body
 ⑥ React updates state
```

The URLs, the status codes and the JSON stay the same. So the React app needs **no change** in Exercises 1 and 2. That is the Lab 5 rule at work: the **server owns the data**, and React only shows a copy.

**The database.** We use **SQLite**: the whole database is one file, `events.db`, inside `server/`. There is nothing to install and no database server to start. With PostgreSQL or MySQL, only the driver and the connection change; the ideas in this lab stay the same.

> **Windows:** as in Lab 5, run every command in **Git Bash**.

---

# Exercise 0 — Start From Lab 5

### Goal

A copy of your Lab 5 app in `lab7/`, running as before.

---

## Step 1 — Copy the Project

From your `webdev-labs` repository:

```bash
cp -r lab5 lab7
cd lab7/server
npm install
```

Open a **second** terminal for the client:

```bash
cd lab7/client
npm install
```

**If you did the Lab 5 stretch:** in `lab7/server/src/server.js`, delete your `PATCH` route and the `?q=` search. You will rebuild `PATCH` with the database in Exercise 3. The React code can stay as it is.

---

## Step 2 — Run It and Watch the Data Disappear

Start the server (`npm run dev` in `server/`) and the client (`npm run dev` in `client/`). Open `http://localhost:5173` and add an event called **Movie Night**.

Now save `server.js` once, without changing anything. `--watch` restarts the server. Reload the page.

✔ **Checkpoint:** Movie Night is **gone**. This is the problem we fix in this lab.

---

# Exercise 1 — SQL in the Routes

### Goal

The routes send **SQL** to a SQLite database. Events now survive a restart.

---

## Step 1 — Install the Driver

In `lab7/server` (stop the server first with `Ctrl+C`):

```bash
npm install better-sqlite3
```

A **driver** is the library that lets Node.js talk to one kind of database. It does three things: it opens a connection, sends a SQL string with the values **separately**, and gives back the rows as JavaScript objects. `better-sqlite3` is a driver for SQLite.

Add the database file to `lab7/server/.gitignore`:

```text
node_modules/
events.db
```

**Why?** The database holds **data**, not code. Each developer has their own copy; it does not belong on GitHub.

---

## Step 2 — Open the Database and Create the Table

Create `lab7/server/src/db.js`:

```js
import Database from "better-sqlite3";

// Open the database file. It is created the first time.
export const db = new Database("events.db");

// Create the table, only if it does not exist yet.
db.exec(`
  CREATE TABLE IF NOT EXISTS events (
    id    INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    date  TEXT NOT NULL,
    place TEXT NOT NULL
  )
`);

// Put the three Lab 5 events in an empty table.
const { count } = db.prepare("SELECT COUNT(*) AS count FROM events").get();
if (count === 0) {
  const insert = db.prepare("INSERT INTO events (title, date, place) VALUES (?, ?, ?)");
  insert.run("Hackathon Kick-off", "2026-12-04", "Main Hall");
  insert.run("Football: CS vs EE", "2026-12-06", "Sports Field");
  insert.run("Career Talk: Working Remotely", "2026-12-10", "Room B12");
}
```

**Read it:**

|Code|What it does|
|---|---|
|`new Database("events.db")`|Opens the file `events.db` in the folder where you start the server (`server/`). Creates it if it is missing|
|`db.exec(...)`|Runs SQL that returns nothing, here a `CREATE TABLE`|
|`IF NOT EXISTS`|The server runs this at every start. The second time, the table exists and nothing happens|
|`INTEGER PRIMARY KEY AUTOINCREMENT`|**The database** chooses each new id: `1`, `2`, `3`… and never reuses a deleted one. No more `nextId`|
|`db.prepare(sql)`|Prepares a SQL statement once, so you can run it many times|
|`.get()` / `.run(...)`|`.get()` returns the first row. `.run(...)` runs the statement with these values and returns how many rows changed|
|`?`|A **placeholder**. The values given to `.run(...)` fill the `?` in order, and are sent **separately** from the SQL text|

---

## Step 3 — The Routes in SQL

Replace **all** of `lab7/server/src/server.js` with:

```js
import express from "express";
import { db } from "./db.js";

const app = express();
const PORT = 3000;

function sendError(res, status, code, message, details) {
  const error = { code, message };
  if (details) {
    error.details = details;
  }
  return res.status(status).json({ error });
}

function validateEvent(body) {
  const errors = {};
  if (typeof body.title !== "string" || body.title.trim() === "") {
    errors.title = "A title is required.";
  }
  if (typeof body.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(body.date)) {
    errors.date = "The date must look like 2026-12-31.";
  }
  if (typeof body.place !== "string" || body.place.trim() === "") {
    errors.place = "A place is required.";
  }
  return errors;
}

// ---- Middleware ----
app.use(express.json());

// ---- Routes ----
app.get("/api/events", (req, res) => {
  const events = db.prepare("SELECT * FROM events ORDER BY id").all();
  res.json(events);
});

app.post("/api/events", (req, res) => {
  const body = req.body ?? {};
  const errors = validateEvent(body);

  if (Object.keys(errors).length > 0) {
    return sendError(res, 422, "VALIDATION_ERROR", "Please correct the event.", errors);
  }

  const event = db
    .prepare("INSERT INTO events (title, date, place) VALUES (?, ?, ?) RETURNING *")
    .get(body.title.trim(), body.date, body.place.trim());

  return res.status(201).json(event);
});

app.delete("/api/events/:id", (req, res) => {
  const result = db.prepare("DELETE FROM events WHERE id = ?").run(req.params.id);

  if (result.changes === 0) {
    return sendError(res, 404, "NOT_FOUND", `No event with id "${req.params.id}".`);
  }
  return res.status(204).end();
});

app.listen(PORT, () => console.log(`Events API on http://localhost:${PORT}`));
```

**Read it: what changed from Lab 5?** `sendError`, `validateEvent` and the middleware are the same. The `events` array and `nextId` are gone. Each route now runs **one SQL statement**:

|Route|Lab 5 (array)|Now (SQL)|
|---|---|---|
|`GET`|`res.json(events)`|`SELECT * ... ORDER BY id` with `.all()`: **all** rows, as an array|
|`POST`|`events.push(event)`|`INSERT ... RETURNING *` with `.get()`: the **new row**, with the id the database chose|
|`DELETE`|`findIndex` + `splice`|`DELETE ... WHERE id = ?` with `.run()`: `result.changes` says how many rows were deleted. `0` → `404`|

Three methods, three kinds of answer:

|Method|Returns|Use it when the SQL…|
|---|---|---|
|`.all(...)`|An array of rows|returns many rows|
|`.get(...)`|One row, or `undefined`|returns one row (`RETURNING *` returns the inserted row)|
|`.run(...)`|`{ changes }`|returns nothing; you only need to know how many rows changed|

`ORDER BY id` keeps the events in the order they were created. Without it, SQL does not promise any order.

Start the server again: `npm run dev`.

---

## Step 4 — Test With `curl`

```bash
curl http://localhost:3000/api/events

curl -i -X POST http://localhost:3000/api/events \
  -H "Content-Type: application/json" \
  -d '{"title":"Movie Night","date":"2026-12-12","place":"Amphi A"}'

curl -i -X DELETE http://localhost:3000/api/events/2
curl -i -X DELETE http://localhost:3000/api/events/2
```

✔ **Checkpoint:**

|Request|Expected|
|---|---|
|`GET`|The three events, with ids `1`, `2`, `3` (numbers now, not `"e1"`)|
|`POST`|`201` and `{"id":4,"title":"Movie Night",...}`|
|First `DELETE`|`204`|
|Second `DELETE`|`404`: the row is already gone|

A file `events.db` has appeared in `server/`. That is the whole database.

### See It: The Data Survives a Restart

Save `server.js` once to restart the server, then:

```bash
curl http://localhost:3000/api/events
```

Movie Night is **still there**, and event `2` is still deleted. The data is in `events.db` on disk, not in the memory of the Node process. This time the restart changed nothing.

### See It: React Did Not Change

Open `http://localhost:5173`. The app works as in Lab 5: the list, the form, the Delete button. Add an event, then restart the server and reload the page: it stays.

You did not touch a single line of React. The ids are now numbers, but React only uses them as a `key` and inside a URL (`/api/events/${id}`), so it does not care. The API kept its **contract**: the same URLs, statuses and JSON shape.

---

## Step 5 — See It: Why Values Go in `?`

To understand why we always use `?`, you will add a **wrong** route for a moment.

Add this route **above** `app.listen(...)`:

```js
// ---- TEMPORARY: builds SQL the WRONG way. Delete it after Step 5. ----
app.get("/api/unsafe/events/:id", (req, res) => {
  const sql = `SELECT * FROM events WHERE id = '${req.params.id}'`;
  console.log(sql);
  res.json(db.prepare(sql).all());
});
```

The id from the URL is pasted **inside** the SQL text. Open these two URLs in your browser:

```text
http://localhost:3000/api/unsafe/events/1
http://localhost:3000/api/unsafe/events/x' OR '1'='1
```

The first returns event 1, as expected. The second returns **every** event. Look at the server terminal:

```text
SELECT * FROM events WHERE id = 'x' OR '1'='1'
```

The text from the URL became **part of the SQL**: `OR '1'='1'` is true for every row. This is **SQL injection**. With a `DELETE` or an `UPDATE`, the same trick would change every row.

With `?`, the value travels **separately** from the SQL. The database never reads it as SQL: `x' OR '1'='1` would just be an id that matches no row.

**Now delete the temporary route.** From now on, every value goes through a placeholder.

---

# Exercise 2 — The Same API With an ORM

### Goal

The same three routes, written with **Drizzle**, an ORM. No SQL strings left in `server.js`.

Look at what Exercise 1 asked you to write by hand: the table in a SQL string, column names repeated in every query, values matched to `?` **by position**. An **ORM** (Object-Relational Mapper) takes over that work:

|Job|What it means|
|---|---|
|Schema as code|You describe the table **once**, in a JavaScript file|
|Query API|You call methods; the ORM writes the SQL, always with placeholders|
|Result mapping|Rows come back as objects with the right JavaScript types|
|Migrations|When the schema changes, the ORM writes the `ALTER TABLE`|

Many ORMs exist for Node.js: Drizzle, Prisma, Sequelize, TypeORM… They all do these four jobs. We use **Drizzle** in this lab because its queries read like the SQL you just wrote. The ★ Stretch lets you try another one.

---

## Step 1 — Install

Stop the server (`Ctrl+C`). In `lab7/server`:

```bash
npm install drizzle-orm@0.45
npm install --save-dev drizzle-kit@0.31
```

|Package|Role|
|---|---|
|`drizzle-orm`|Builds the queries in your routes. It uses `better-sqlite3` underneath: the driver is still there|
|`drizzle-kit`|A command-line tool for **migrations**. Only used while developing: `--save-dev`|

The versions are pinned (`@0.45`, `@0.31`) so that everyone in the class runs the same code. If npm prints `allow-scripts` warnings, you can ignore them for this lab.

---

## Step 2 — Describe the Table

Create the folder `lab7/server/src/db/` and the file `src/db/schema.js`:

```js
import { sqliteTable, integer, text } from "drizzle-orm/sqlite-core";

export const events = sqliteTable("events", {
  id: integer().primaryKey({ autoIncrement: true }),
  title: text().notNull(),
  date: text().notNull(),
  place: text().notNull(),
});
```

**Read it:** this is the `CREATE TABLE` from Exercise 1, written in JavaScript. Compare them line by line:

|SQL (Exercise 1)|Drizzle|
|---|---|
|`CREATE TABLE IF NOT EXISTS events (`|`sqliteTable("events", {`|
|`id INTEGER PRIMARY KEY AUTOINCREMENT`|`id: integer().primaryKey({ autoIncrement: true })`|
|`title TEXT NOT NULL`|`title: text().notNull()`|

This file is now the **single source of truth** for the shape of an event. The routes will import `events` from here, so a column name is written in **one** place.

---

## Step 3 — Configure `drizzle-kit`

Create `lab7/server/drizzle.config.js` (in `server/`, **not** in `src/`):

```js
import { defineConfig } from "drizzle-kit";

export default defineConfig({
  dialect: "sqlite",
  schema: "./src/db/schema.js",
  out: "./drizzle",
  dbCredentials: { url: "events.db" },
});
```

**Read it:** it tells `drizzle-kit` which kind of database we use (`dialect`), where the schema is, where to write the migration files (`out`), and which database file to change.

Add three scripts to `package.json`:

```bash
npm pkg set scripts.db:generate="drizzle-kit generate"
npm pkg set scripts.db:migrate="drizzle-kit migrate"
npm pkg set scripts.db:seed="node src/db/seed.js"
```

---

## Step 4 — Create the Table With a Migration

In Exercise 1, `db.js` created the table at every start. From now on, **migrations** create and change the tables. A migration history must start from an empty database, so delete the old file first:

```bash
rm events.db
```

Then:

```bash
npm run db:generate -- --name create_events
npm run db:migrate
```

✔ **Checkpoint:** a folder `drizzle/` appeared, with a file `drizzle/0000_create_events.sql`. Open it:

```sql
CREATE TABLE `events` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`title` text NOT NULL,
	`date` text NOT NULL,
	`place` text NOT NULL
);
```

**Read it:**

|Command|What it does|
|---|---|
|`db:generate`|Compares `schema.js` with the previous migrations and **writes** the SQL needed to catch up, in a new file|
|`db:migrate`|**Runs** on `events.db` every migration file it has not run yet, and remembers which ones it ran|

`drizzle-kit` wrote the same SQL as you did in Exercise 1. The `drizzle/` folder **is** committed to Git: every teammate runs the same files and gets the same tables. Only `events.db` stays out.

---

## Step 5 — Connect and Seed

Create `lab7/server/src/db/index.js`:

```js
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";

const sqlite = new Database("events.db");

// logger: true prints every SQL query that Drizzle sends.
export const db = drizzle(sqlite, { logger: true });
```

Create `lab7/server/src/db/seed.js`:

```js
import { db } from "./index.js";
import { events } from "./schema.js";

await db.delete(events);
await db.insert(events).values([
  { title: "Hackathon Kick-off", date: "2026-12-04", place: "Main Hall" },
  { title: "Football: CS vs EE", date: "2026-12-06", place: "Sports Field" },
  { title: "Career Talk: Working Remotely", date: "2026-12-10", place: "Room B12" },
]);
console.log("Seeded 3 events.");
```

Delete `src/db.js` from Exercise 1: `src/db/index.js` replaces it. Then run the seed:

```bash
npm run db:seed
```

✔ **Checkpoint:** the terminal shows `Seeded 3 events.`, after an `insert into "events" ...` line printed by the logger.

**Read it:**

* ` drizzle(sqlite, ...)`wraps the `better-sqlite3` connection: Drizzle **writes** the SQL, the driver still **sends** it.
* There is no `CREATE TABLE` in `index.js`. Migrations own the schema now.
* ` seed.js`empties the table, then inserts the three starting events. Run it again whenever you want a fresh start.
* ` .values([...])`takes plain objects: each value sits next to its column name. No `?` to count.

---

## Step 6 — The Routes With Drizzle

In `server.js`, replace this import line:

```js
import { db } from "./db.js";
```

with:

```js
import { eq } from "drizzle-orm";
import { db } from "./db/index.js";
import { events } from "./db/schema.js";
```

Then replace the **three routes** (everything between `// ---- Routes ----` and `app.listen`) with:

```js
app.get("/api/events", async (req, res) => {
  const result = await db.select().from(events).orderBy(events.id);
  res.json(result);
});

app.post("/api/events", async (req, res) => {
  const body = req.body ?? {};
  const errors = validateEvent(body);

  if (Object.keys(errors).length > 0) {
    return sendError(res, 422, "VALIDATION_ERROR", "Please correct the event.", errors);
  }

  const [event] = await db
    .insert(events)
    .values({ title: body.title.trim(), date: body.date, place: body.place.trim() })
    .returning();

  return res.status(201).json(event);
});

app.delete("/api/events/:id", async (req, res) => {
  const deleted = await db
    .delete(events)
    .where(eq(events.id, Number(req.params.id)))
    .returning();

  if (deleted.length === 0) {
    return sendError(res, 404, "NOT_FOUND", `No event with id "${req.params.id}".`);
  }
  return res.status(204).end();
});
```

**Read it: SQL → Drizzle.**

|Exercise 1 (SQL)|Exercise 2 (Drizzle)|
|---|---|
|`SELECT * FROM events ORDER BY id`|`db.select().from(events).orderBy(events.id)`|
|`INSERT INTO events (title, date, place) VALUES (?, ?, ?)`|`db.insert(events).values({ title, date, place })`|
|`RETURNING *`|`.returning()`|
|`DELETE FROM events WHERE id = ?`|`db.delete(events).where(eq(events.id, id))`|

Four differences to notice:

|Code|Why|
|---|---|
|`async` / `await`|Drizzle queries return **promises**. Forget `await` and `res.json` receives a pending query instead of rows|
|`const [event] = ...`|`.returning()` always gives an **array**. `[event]` takes its first item|
|`eq(events.id, ...)`|`eq` means `=`. It takes a **column** from the schema, not a string: a typo like `events.titel` is `undefined` and fails immediately|
|`Number(req.params.id)`|URL parameters are strings; the `id` column holds integers. `Number("abc")` is `NaN`, which matches no row → `404`|

Start the server: `npm run dev`.

---

## Step 7 — Test It, and Read the SQL

Run the four `curl` commands from Exercise 1, Step 4 again.

✔ **Checkpoint:** the same answers as in Exercise 1: `200`, `201`, `204`, `404`. And the React app still works without any change.

### See It: The SQL That Drizzle Writes

Look at the **server terminal**. With `logger: true`, Drizzle prints every query:

```text
Query: select "id", "title", "date", "place" from "events" order by "events"."id"
Query: insert into "events" ("id", "title", "date", "place") values (null, ?, ?, ?)
       returning "id", "title", "date", "place" -- params: ["Movie Night", "2026-12-12", "Amphi A"]
Query: delete from "events" where "events"."id" = ? returning ... -- params: [2]
```

* It is almost the SQL you wrote by hand in Exercise 1.
* Every value is in `params`, behind a `?`. With an ORM you **cannot forget** a placeholder: injection through these routes is not possible.
* When a route returns the wrong data, read these lines first. They show exactly what the database was asked.

---

# Exercise 3 — Change the Schema With a Migration

### Goal

Each event gets a **"Going"** flag. You add the column with a **migration**, without losing the events already stored, then build the feature through the six steps: `PATCH` route, then a button in React.

|Step|Here|
|---|---|
|① The user does something|Clicks **Going?**|
|② React sends a request|`fetch("/api/events/1", { method: "PATCH", body: {"going": true} })`|
|③④ The server answers|Updates the row → `200` + the event, or `404` / `422`|
|⑤ React reads the answer|`res.ok`?|
|⑥ React updates state|Replaces that event in the list with the server's version|

---

## Step 1 — Add the Column to the Schema

First, add an event from the React app (for example **Movie Night**), so the table holds data you want to keep.

In `src/db/schema.js`, add one line after `place`:

```js
  place: text().notNull(),
  going: integer({ mode: "boolean" }).notNull().default(false),
```

**Read it:** SQLite has no boolean type: it stores `0` and `1` in an `integer` column. `mode: "boolean"` tells Drizzle to convert: `true` ↔ `1`, `false` ↔ `0`. `.default(false)` gives every existing and new event `going: false`.

---

## Step 2 — Generate and Run the Migration

Stop the server, then:

```bash
npm run db:generate -- --name add_going
npm run db:migrate
```

✔ **Checkpoint:** a new file `drizzle/0001_add_going.sql`:

```sql
ALTER TABLE `events` ADD `going` integer DEFAULT false NOT NULL;
```

Start the server and list the events:

```bash
npm run dev
curl http://localhost:3000/api/events
```

Every event, Movie Night included, is still there, now with `"going": false`.

**Read it:** this is why we use migrations. In Exercise 1, `CREATE TABLE IF NOT EXISTS` would have done **nothing** here, because the table already existed. You would have had to write the `ALTER TABLE` yourself and run it on every copy of the database. Now you changed **one line** in `schema.js`; `drizzle-kit` wrote the SQL and kept the data. A teammate who pulls your code runs `npm run db:migrate` and gets the same column.

---

## Step 3 — The `PATCH` Route

In `server.js`, add this route after the `DELETE` route:

```js
app.patch("/api/events/:id", async (req, res) => {
  const body = req.body ?? {};

  if (typeof body.going !== "boolean") {
    return sendError(res, 422, "VALIDATION_ERROR", "Please correct the event.", {
      going: "going must be true or false."
    });
  }

  const [event] = await db
    .update(events)
    .set({ going: body.going })
    .where(eq(events.id, Number(req.params.id)))
    .returning();

  if (!event) {
    return sendError(res, 404, "NOT_FOUND", `No event with id "${req.params.id}".`);
  }
  return res.json(event);
});
```

**Read it:**

* We **validate first**: `going` must be exactly `true` or `false`, not `"yes"` → `422`.
* ` .update(events).set({ going })`is `UPDATE events SET going = ?`. The `.where(...)` is essential: without it, **every** event would change.
* ` .returning()`gives the updated rows. No row → the id does not exist → `404`.

Test it:

```bash
curl -i -X PATCH http://localhost:3000/api/events/1 \
  -H "Content-Type: application/json" \
  -d '{"going":true}'

curl -i -X PATCH http://localhost:3000/api/events/1 \
  -H "Content-Type: application/json" \
  -d '{"going":"yes"}'

curl -i -X PATCH http://localhost:3000/api/events/99 \
  -H "Content-Type: application/json" \
  -d '{"going":true}'
```

✔ **Checkpoint:** `200` with `"going":true`, then `422`, then `404`.

### See It: `true` in JSON, `1` in the Database

Ask the database directly, without Drizzle. Stop the server (`Ctrl+C`), then in `server/`:

```bash
node -e 'const D = require("better-sqlite3"); console.log(new D("events.db").prepare("SELECT id, title, going FROM events").all())'
```

```text
[
  { id: 1, title: 'Hackathon Kick-off', going: 1 },
  { id: 3, title: 'Career Talk: Working Remotely', going: 0 },
  ...
]
```

The database stores `1` and `0`. Your API sent `true` and `false`. That conversion is the ORM's **result mapping**: the schema says the column is a boolean, so Drizzle converts in both directions. With raw SQL, you would write that conversion yourself in every route.

Start the server again: `npm run dev`.

---

## Step 4 — The Button in React

In `client/src/App.jsx`, add this function after `handleDelete`:

```jsx
  async function handleToggleGoing(event) {
    setError("");
    try {
      const res = await fetch(`/api/events/${event.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ going: !event.going })
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error.message);
      }
      setEvents((prev) => prev.map((e) => (e.id === data.id ? data : e)));
    } catch (err) {
      setError(err.message);
    }
  }
```

In the `<li>`, replace the Delete button with:

```jsx
            <span>
              <button onClick={() => handleToggleGoing(event)}>
                {event.going ? "✓ Going" : "Going?"}
              </button>{" "}
              <button onClick={() => handleDelete(event.id)}>Delete</button>
            </span>
```

**Read it:**

* ` !event.going`sends the **opposite** of the current value: the button toggles.
* ` PATCH`+ JSON body + `Content-Type`, as for `POST` in Lab 5.
* ` prev.map(...)`builds a new array where the event with the same id is replaced by **the server's version** (`data`). We show what the database stored, not what we hoped it stored.
* ` event.going`is a real boolean, thanks to the result mapping. With `1` / `0` it would still work here, but `"going": 0` in an API is confusing for anyone who reads it.

✔ **Checkpoint:**

|Test|Expected|
|---|---|
|Click **Going?** on an event|It becomes **✓ Going**|
|Reload the page|Still **✓ Going**|
|Restart the server, reload again|Still **✓ Going**: it is in `events.db`|
|Click **✓ Going**|Back to **Going?**|

---

# Wrap-Up: Three Ways to Store the Same Events

||Lab 5: array|Exercise 1: SQL + driver|Exercises 2–3: ORM|
|---|---|---|---|
|Survives a restart|No|Yes|Yes|
|The table is described in|Nowhere|A SQL string in `db.js`|`schema.js`, once|
|List|`res.json(events)`|`prepare("SELECT ...").all()`|`db.select().from(events)`|
|Create|`events.push(...)`|`INSERT ... VALUES (?, ?, ?)`|`db.insert(events).values({...})`|
|Delete|`findIndex` + `splice`|`DELETE ... WHERE id = ?`|`db.delete(events).where(eq(...))`|
|Values in the SQL|—|You must use `?` every time|Always parameters|
|Add a column|Edit the objects|`ALTER TABLE` by hand, on every copy|Change `schema.js`, generate, migrate|
|Booleans|`true` / `false`|`1` / `0`, convert by hand|`true` / `false`|

In all three, the six steps and the React app stayed the same. Only step ④, "the route changes the data", moved from an array to a database.

---

# ★ Stretch (optional)

Finished early? These are **not** guided.

1.  **Search on the server.** `GET /api/events?q=talk` returns only the events whose title contains `q`. In Drizzle, `like` from `drizzle-orm` builds a `LIKE` condition: `` .where(like(events.title, `%${q}%`)) ``. Check in the logger that `q` is still sent as a **parameter**. In React, add a search box (Lab 5 stretch).
2.  **Another migration.** Add a `capacity` column (a whole number, optional). Generate and run the migration, accept it in `POST` with validation, and show it in the list.
3.  **Another ORM.** In a new Git branch, redo Exercise 2 with **Prisma** or **Sequelize**. Find each of the four jobs: where is the schema? How do you query? What comes back? How are migrations made? Write the answers in `lab7/OTHER_ORM.md`.

---

# Deliverables

Commit and push on GitHub:

```text
lab7/
├── server/
│   ├── .gitignore            node_modules/ and events.db
│   ├── package.json          with db:generate, db:migrate, db:seed
│   ├── drizzle.config.js
│   ├── drizzle/              0000_create_events.sql, 0001_add_going.sql, meta/
│   └── src/
│       ├── server.js         GET, POST, DELETE, PATCH with Drizzle
│       └── db/
│           ├── schema.js
│           ├── index.js
│           └── seed.js
└── client/                   App.jsx with the Going button
```

`events.db` must **not** be in the repository. Anyone who clones it runs `npm install`, `npm run db:migrate`, `npm run db:seed`, then `npm run dev`.
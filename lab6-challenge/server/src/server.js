import "dotenv/config";
import bcrypt from "bcryptjs";
import express from "express";
import cookieParser from "cookie-parser";
import jwt from "jsonwebtoken";
import { randomBytes } from "node:crypto";



const app = express();
const PORT = 3000;

// ---- Data (in memory) ----
const users = [
  { id: "u1", email: "admin@events.dev", role: "admin",
    passwordHash: await bcrypt.hash("admin-pass-123", 12) }
];
let nextUserId = 2;
const refreshTokens = new Map();

const events = [
  { id: "e1", title: "Hackathon Kick-off", date: "2026-12-04", place: "Main Hall", ownerId: "u1" },
  { id: "e2", title: "Football: CS vs EE", date: "2026-12-06", place: "Sports Field", ownerId: "u1" },
  { id: "e3", title: "Career Talk: Working Remotely", date: "2026-12-10", place: "Room B12", ownerId: "u1" }
];
let nextId = 4;

function sendError(res, status, code, message, details) {
  const error = { code, message };
  if (details) {
    error.details = details;
  }
  return res.status(status).json({ error });
}
function publicUser(user) {
  return { id: user.id, email: user.email, role: user.role };
}

// ---- Middleware ----
app.use(express.json());
app.use(cookieParser());

// ---- Routes go here ----
app.post("/api/auth/register", async (req, res) => {
  const { email, password } = req.body ?? {};

  if (typeof email !== "string" || !email.includes("@")
      || typeof password !== "string" || password.length < 8) {
    return sendError(res, 422, "VALIDATION_ERROR",
      "A valid email and a password of 8+ characters are required.");
  }
  if (users.some((u) => u.email === email)) {
    return sendError(res, 409, "EMAIL_TAKEN", "This email is already registered.");
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const user = { id: `u${nextUserId++}`, email, passwordHash, role: "student" };
  users.push(user);
  res.status(201).json(publicUser(user));
});

app.post("/api/auth/login", async (req, res) => {
  const { email, password } = req.body ?? {};

  const user = users.find((u) => u.email === email);

  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    return sendError(res, 401, "INVALID_CREDENTIALS", "Invalid email or password.");
  }

  const token = jwt.sign(
    { sub: user.id, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: "15m" }
  );

  const refreshToken = randomBytes(40).toString("hex");

  refreshTokens.set(refreshToken, user.id);

  res.cookie("refreshToken", refreshToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: false,
    path: "/api/auth",
    maxAge: 7 * 24 * 60 * 60 * 1000
  });

  res.json({ token, user: publicUser(user) });
});

app.post("/api/auth/refresh", (req, res) => {
  const oldRefreshToken = req.cookies.refreshToken;

  const userId = refreshTokens.get(oldRefreshToken);

  if (!userId) {
    return sendError(res, 401, "INVALID_REFRESH_TOKEN", "Please log in again.");
  }

  const user = users.find((u) => u.id === userId);

  if (!user) {
    refreshTokens.delete(oldRefreshToken);
    return sendError(res, 401, "INVALID_REFRESH_TOKEN", "Please log in again.");
  }

  refreshTokens.delete(oldRefreshToken);

  const token = jwt.sign(
    { sub: user.id, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: "15m" }
  );

  const newRefreshToken = randomBytes(40).toString("hex");
  refreshTokens.set(newRefreshToken, user.id);

  res.cookie("refreshToken", newRefreshToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: false,
    path: "/api/auth",
    maxAge: 7 * 24 * 60 * 60 * 1000
  });

  res.json({ token, user: publicUser(user) });
});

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

function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return sendError(res, 401, "UNAUTHENTICATED", "Please log in.");
  }

  const token = authHeader.split(" ")[1];

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const user = users.find((u) => u.id === payload.sub);

    if (!user) {
      return sendError(res, 401, "UNAUTHENTICATED", "Please log in.");
    }

    req.user = user;
    next();
  } catch {
    return sendError(res, 401, "UNAUTHENTICATED", "Invalid or expired token.");
  }
}
function requireRole(role){
  return (req, res, next) => {
    if(req.user.role!==role){
      return sendError(res,403,"FORBIDDEN","You do not have permission.");
  }
  next();
  };
}


app.post("/api/auth/logout", (req, res) => {
  const refreshToken = req.cookies.refreshToken;

  if (refreshToken) {
    refreshTokens.delete(refreshToken);
  }

  res.clearCookie("refreshToken", {
    httpOnly: true,
    sameSite: "lax",
    secure: false,
    path: "/api/auth"
  });

  res.status(204).end();
});
app.get("/api/events", (req, res) => {
  res.json(events);
});
app.post("/api/events",requireAuth, (req, res) => {
  const body = req.body ?? {};
  const errors = validateEvent(body);

  if (Object.keys(errors).length > 0) {
    return sendError(res, 422, "VALIDATION_ERROR", "Please correct the event.", errors);
  }

  const event = {
    id: `e${nextId++}`,
    title: body.title.trim(),
    date: body.date,
    place: body.place.trim(),
    ownerId: req.user.id
  };
  events.push(event);

  return res.status(201).json(event);
});

app.delete("/api/events/:id",requireAuth, (req, res) => {
  const index = events.findIndex((event) => event.id === req.params.id);

  if (index === -1) {
    return sendError(res, 404, "NOT_FOUND", `No event with id "${req.params.id}".`);
  }
  const event=events[index];
  if(event.ownerId !== req.user.id && req.user.role !=="admin"){
    return sendError(res,403,"FORBIDDEN","You cannot delete this event.");
  }

  events.splice(index, 1);
  return res.status(204).end();
});
app.get("/api/admin/users", requireAuth, requireRole("admin"), (req, res) => {
  const result = users.map((u) => ({
    ...publicUser(u),
    eventCount: events.filter((event) => event.ownerId === u.id).length
  }));
  res.json(result);
});
app.listen(PORT, () => console.log(`Events API on http://localhost:${PORT}`));
require("dotenv").config();
const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { PrismaClient } = require("@prisma/client");

const app = express();
const db = new PrismaClient();

app.use(express.json());

// AUTH HELPERS
function createToken(user) {
  return jwt.sign(
    { id: user.id, email: user.email },
    process.env.JWT_SECRET,
    { expiresIn: "7d" }
  );
}

// REGISTER
app.post("/auth/register", async (req, res) => {
  const { email, password } = req.body;

  const existing = await db.user.findUnique({ where: { email } });
  if (existing)
    return res.status(400).json({ error: "Email already in use" });

  const passwordHash = await bcrypt.hash(password, 10);

  const user = await db.user.create({
    data: { email, passwordHash }
  });

  res.json({ token: createToken(user) });
});

// LOGIN
app.post("/auth/login", async (req, res) => {
  const { email, password } = req.body;

  const user = await db.user.findUnique({ where: { email } });
  if (!user) return res.status(400).json({ error: "Invalid credentials" });

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) return res.status(400).json({ error: "Invalid credentials" });

  res.json({ token: createToken(user) });
});

// AUTH MIDDLEWARE
function auth(req, res, next) {
  const header = req.headers.authorization;
  if (!header) return res.status(401).json({ error: "No token provided" });

  const token = header.split(" ")[1];
  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ error: "Invalid token" });
  }
}

// CREATE QUOTE
app.post("/quotes", auth, async (req, res) => {
  const { text, author, bookTitle } = req.body;

  const quote = await db.quote.create({
    data: {
      text,
      author,
      bookTitle,
      userId: req.user.id
    }
  });

  res.json(quote);
});

// GET QUOTES
app.get("/quotes", auth, async (req, res) => {
  const quotes = await db.quote.findMany({
    where: { userId: req.user.id },
    orderBy: { createdAt: "desc" }
  });

  res.json(quotes);
});

app.listen(3000, () => console.log("API running on port 3000"));

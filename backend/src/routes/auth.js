import bcrypt from "bcryptjs";
import { Router } from "express";
import { z } from "zod";

import { query } from "../db.js";
import { asyncHandler } from "../middleware/errorHandler.js";
import { authenticate, signToken } from "../middleware/auth.js";

const router = Router();

const authSchema = z.object({
  name: z.string().min(2).max(120).optional(),
  email: z.string().email(),
  password: z.string().min(6),
  role: z.enum(["borrower", "lender"])
});

router.post(
  "/register",
  asyncHandler(async (req, res) => {
    const payload = authSchema.required({ name: true }).parse(req.body);
    const passwordHash = await bcrypt.hash(payload.password, 12);

    const { rows } = await query(
      `INSERT INTO users (name, email, password_hash, role)
       VALUES ($1, $2, $3, $4)
       RETURNING id, name, email, role, created_at`,
      [payload.name, payload.email.toLowerCase(), passwordHash, payload.role]
    );

    const token = signToken(rows[0]);
    res.status(201).json({ user: rows[0], token });
  })
);

router.post(
  "/login",
  asyncHandler(async (req, res) => {
    const payload = authSchema.omit({ name: true }).parse(req.body);
    const { rows } = await query("SELECT * FROM users WHERE email = $1", [
      payload.email.toLowerCase()
    ]);
    const user = rows[0];

    if (!user || user.role !== payload.role) {
      return res.status(401).json({ message: "Invalid credentials or role" });
    }

    const validPassword = await bcrypt.compare(payload.password, user.password_hash);
    if (!validPassword) {
      return res.status(401).json({ message: "Invalid credentials or role" });
    }

    const safeUser = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      created_at: user.created_at
    };

    res.json({ user: safeUser, token: signToken(safeUser) });
  })
);

router.get(
  "/me",
  authenticate,
  asyncHandler(async (req, res) => {
    const { rows } = await query(
      "SELECT id, name, email, role, created_at FROM users WHERE id = $1",
      [req.user.sub]
    );

    if (!rows[0]) {
      return res.status(404).json({ message: "User not found" });
    }

    return res.json({ user: rows[0] });
  })
);

export default router;

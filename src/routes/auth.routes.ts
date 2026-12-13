
import { Router } from "express";
import { z } from "zod";

import { authService } from "../services/auth.service";
import { authenticate } from "../middleware/auth.middleware";

export const authRouter = Router();

const loginSchema = z.object({
  email: z.string().email().max(254),
  password: z.string().min(1).max(128),
});

// POST /api/auth/login
authRouter.post("/login", async (req, res, next) => {
  try {
    const body = loginSchema.parse(req.body);

    const result = await authService.login(
      body.email,
      body.password,
    );

    res.json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/auth/me
authRouter.get("/me", authenticate, async (req, res, next) => {
  try {
    const user = await authService.getCurrentUser(req.user!.id);

    if (!user) {
      res.status(401).json({
        success: false,
        message: "Pengguna tidak ditemukan.",
      });
      return;
    }

    res.json({
      success: true,
      data: user,
    });
  } catch (error) {
    next(error);
  }
});

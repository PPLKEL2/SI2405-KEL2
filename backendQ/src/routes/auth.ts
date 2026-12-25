import { Router, type Request, type Response } from "express";
import {
  SESSION_COOKIE_NAME,
  clearSessionCookie,
  createSessionForUser,
  destroySessionByToken,
  getSessionFromRequest,
  getSessionTtlSeconds,
  hashPassword,
  parseCookieHeader,
  resolveRoleRedirectPath,
  setSessionCookie,
  toPublicUser,
  verifyPassword,
} from "../auth/security.js";
import { toNewUserAccount, validateRegistrationInput } from "../auth/registration.js";
import { flushAndGetSyncError } from "../storage/db.js";
import { userRepository } from "../storage/user-repository.js";
import crypto from "node:crypto";

export const authRouter = Router();

// Pembatasan laju pendaftaran per IP (mencegah pembuatan akun massal / brute force).
const REGISTER_WINDOW_MS = 15 * 60 * 1000;
const registerAttempts = new Map<string, { count: number; resetAt: number }>();

function getRegisterLimit(): number {
  const n = Number(process.env.REGISTER_RATE_LIMIT_MAX);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 20;
}

export function resetRegisterRateLimit(): void {
  registerAttempts.clear();
}

function isRegisterRateLimited(ip: string): boolean {
  const now = Date.now();
  const entry = registerAttempts.get(ip);
  if (!entry || now > entry.resetAt) {
    registerAttempts.set(ip, { count: 1, resetAt: now + REGISTER_WINDOW_MS });
    return false;
  }
  entry.count += 1;
  return entry.count > getRegisterLimit();
}

authRouter.post("/register", async (req: Request, res: Response) => {
  if (isRegisterRateLimited(req.ip || "unknown")) {
    res.status(429).json({
      success: false,
      code: "RATE_LIMITED",
      error: "Terlalu banyak percobaan pendaftaran. Coba lagi beberapa menit lagi.",
    });
    return;
  }

  const validation = validateRegistrationInput(req.body ?? {});
  if (!validation.ok || !validation.data) {
    res.status(400).json({
      success: false,
      code: "VALIDATION_ERROR",
      error: Object.values(validation.errors)[0],
      errors: validation.errors,
    });
    return;
  }

  const data = validation.data;
  if (userRepository.findByEmail(data.email)) {
    res.status(409).json({
      success: false,
      code: "EMAIL_ALREADY_REGISTERED",
      error: "Email ini sudah terdaftar. Silakan masuk atau gunakan email lain.",
      errors: { email: "Email ini sudah terdaftar." },
    });
    return;
  }

  // Kata sandi di-hash dengan scrypt + salt acak; teks asli tidak pernah disimpan.
  const account = toNewUserAccount(data, hashPassword(data.password), `usr-${crypto.randomUUID()}`);
  if (!userRepository.addUser(account)) {
    res.status(409).json({
      success: false,
      code: "EMAIL_ALREADY_REGISTERED",
      error: "Email ini sudah terdaftar. Silakan masuk atau gunakan email lain.",
      errors: { email: "Email ini sudah terdaftar." },
    });
    return;
  }

  // Pastikan akun benar-benar tersimpan di database sebelum menyatakan berhasil.
  const syncError = await flushAndGetSyncError();
  if (syncError) {
    userRepository.removeUserById(account.id);
    res.status(503).json({
      success: false,
      code: "STORAGE_UNAVAILABLE",
      error: "Akun belum dapat disimpan saat ini. Silakan coba lagi beberapa saat lagi.",
    });
    return;
  }

  const { signedToken, session } = createSessionForUser(account);
  setSessionCookie(res, signedToken, req);

  res.status(201).json({
    success: true,
    message: "Akun berhasil dibuat.",
    data: {
      user: toPublicUser(session),
      session: {
        createdAt: session.createdAt,
        expiresAt: session.expiresAt,
        maxAgeSeconds: getSessionTtlSeconds(),
      },
      redirectTo: resolveRoleRedirectPath(session.role),
    },
  });
});

authRouter.post("/login", async (req: Request, res: Response) => {
  const email = String(req.body?.email ?? "").trim();
  const password = String(req.body?.password ?? "");

  if (!email || !password) {
    res.status(400).json({
      success: false,
      code: "VALIDATION_ERROR",
      error: "Email dan kata sandi wajib diisi.",
    });
    return;
  }

  let user = userRepository.findByEmail(email);
  if (!user) {
    await userRepository.syncFromDb();
    user = userRepository.findByEmail(email);
  }
  if (!user || !user.isActive || !verifyPassword(password, user.passwordHash)) {
    res.status(401).json({
      success: false,
      code: "INVALID_CREDENTIALS",
      error: "Email atau kata sandi yang Anda masukkan tidak sesuai.",
    });
    return;
  }

  const { signedToken, session } = createSessionForUser(user);
  setSessionCookie(res, signedToken, req);

  res.json({
    success: true,
    data: {
      user: toPublicUser(session),
      session: {
        createdAt: session.createdAt,
        expiresAt: session.expiresAt,
        maxAgeSeconds: getSessionTtlSeconds(),
      },
      redirectTo: resolveRoleRedirectPath(session.role),
    },
  });
});

authRouter.post("/logout", (req: Request, res: Response) => {
  const cookies = parseCookieHeader(req.headers.cookie);
  destroySessionByToken(cookies[SESSION_COOKIE_NAME]);
  clearSessionCookie(res, req);
  res.json({
    success: true,
    message: "Berhasil keluar dari sesi.",
  });
});

authRouter.get("/me", (req: Request, res: Response) => {
  const session = getSessionFromRequest(req);
  if (!session) {
    res.status(401).json({
      success: false,
      code: "UNAUTHENTICATED",
      error: "Belum masuk atau sesi telah berakhir.",
    });
    return;
  }

  res.json({
    success: true,
    data: {
      user: toPublicUser(session),
      session: {
        createdAt: session.createdAt,
        expiresAt: session.expiresAt,
        maxAgeSeconds: getSessionTtlSeconds(),
      },
      redirectTo: resolveRoleRedirectPath(session.role),
    },
  });
});

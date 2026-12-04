import { authentication, emailVereficationResend } from "@/lib/rateLimit";
import { connection } from "next/server";

export async function checkEmailCooldown(email: string) {
  await connection();

  const cooldown = await emailVereficationResend.limit(email.trim().toLowerCase());

  return {
    allowed: cooldown.success,
    limit: cooldown.limit,
    remaining: cooldown.remaining,
    retryAfter: Math.max(1, Math.ceil((cooldown.reset - Date.now()) / 1000)),
    reset: cooldown.reset,
  };
}

export async function checkAuthCoolDown(ip: string) {
  await connection();

  const cooldown = await authentication.limit(ip);

  return {
    allowed: cooldown.success,
    limit: cooldown.limit,
    remaining: cooldown.remaining,
    retryAfter: Math.max(1, Math.ceil((cooldown.reset - Date.now()) / 1000)),
    reset: cooldown.reset,
  };
}

"use server";

import { checkAuthCoolDown, checkEmailCooldown } from "@/lib/checkRateLimit";
import { getClientIpHeader } from "@/lib/getIp";
import { createClient } from "@/lib/supabase/server";
import { validator } from "@/lib/validator";
import { verifyTurnstile } from "@/lib/verifyTurnstile";
import {
  loginValidator,
  registerValidation,
  emailSchema,
} from "@/validation/auth.validation";
import { redirect } from "next/navigation";

async function rateLimiterHelper(email?: string) {
  let ip = null;
  try {
    ip = await getClientIpHeader();
  } catch (error) {
    console.error("RATE LIMIT IP LOOKUP FAILED:", error);
    return {
      success: false,
      error: "server-error",
      message: "Internal Server Error",
    };
  }

  if (email) {
    const cooldown = await checkEmailCooldown(email);
    if (!cooldown.allowed) {
      return {
        success: false,
        error: "rate-limited",
        message: `Please wait for ${cooldown.retryAfter} s and then retry`,
        retry_after: cooldown.retryAfter,
      };
    }
  }

  const ip_cooldown = await checkAuthCoolDown(ip);

  if (!ip_cooldown.allowed) {
    return {
      success: false,
      error: "rate-limited",
      message: `Please wait for ${ip_cooldown.retryAfter} s and then retry`,
      retry_after: ip_cooldown.retryAfter,
    };
  }

  return null;
}

export async function singIn(formData: FormData) {
  const data = await validator(loginValidator, formData);

  if (!data.success) {
    return {
      success: false,
      error: "validation",
      message: "Please check your information.",
    };
  }

  const safe_data = data.data;

  const rateLimitResult = await rateLimiterHelper(safe_data.email);
  if (rateLimitResult) return rateLimitResult;

  const supaBase = await createClient();

  const { error } = await supaBase.auth.signInWithPassword({
    email: String(safe_data.email),
    password: String(safe_data.password),
  });

  if (error) {
    console.error("SIGN IN FAILED,", error);

    switch (error.code) {
      case "email_not_confirmed":
        return {
          success: false,
          error: "email-confirmation",
          message: "Please confirm your email before signing in.",
        };

      case "invalid_credentials":
      case "user_banned":
        return {
          success: false,
          error: "undefined-credentials",
          message: "Unable to sign in. Please check your credentials",
        };

      default:
        return {
          success: false,
          error: "sign-in",
          message: "Unable to sign in. Please try again.",
        };
    }
  }

  redirect("/chat");
}

export async function singUp(formData: FormData, token: string) {
  const data = await validator(registerValidation, formData);

  if (data.success) {
    const isHuman = await verifyTurnstile(token, "sign_up");

    if (!isHuman) {
      return {
        success: false,
        error: "captcha-failed",
        message: "Verification failed. Please try again.",
      };
    }

    const rateLimitResult = await rateLimiterHelper();
    if (rateLimitResult) return rateLimitResult;

    const supaBase = await createClient();
    const safe_data = data.data;

    const {
      data: { user },
    } = await supaBase.auth.getUser();

    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
    const redirectTo = `${siteUrl}/api/authentication/callback?next=/chat`;

    let authFlow: "updateUser" | "signUp" | null = null;
    let authData:
      | Awaited<ReturnType<typeof supaBase.auth.updateUser>>["data"]
      | Awaited<ReturnType<typeof supaBase.auth.signUp>>["data"]
      | null = null;
    let error:
      | Awaited<ReturnType<typeof supaBase.auth.updateUser>>["error"]
      | Awaited<ReturnType<typeof supaBase.auth.signUp>>["error"]
      | null = null;

    if (user) {
      if (user.is_anonymous) {
        authFlow = "updateUser";
        const res = await supaBase.auth.updateUser(
          {
            email: safe_data.email,
            password: safe_data.password,
          },
          { emailRedirectTo: redirectTo },
        );
        authData = res.data;
        error = res.error;
      } else {
        return {
          success: false,
          error: "sign-up",
          message: "ALREADY AUTHENTICATED",
        };
      }
    } else {
      authFlow = "signUp";
      const res = await supaBase.auth.signUp({
        email: String(safe_data.email),
        password: String(safe_data.password),
        options: { emailRedirectTo: redirectTo },
      });
      authData = res.data;
      error = res.error;
    }

    if (error) {
      console.error("SIGN UP FAILED");

      switch (error.code) {
        case "user_already_exists":
        case "email_exists":
          return {
            success: false,
            error: "email-exists",
            message: "Email already exists. Please sign in.",
          };

        case "weak_password":
          return {
            success: false,
            error: "weak-password",
            message: "Password is too weak. Please choose a stronger password.",
          };

        case "signup_disabled":
        case "email_provider_disabled":
          return {
            success: false,
            error: "sign-up-disabled",
            message: "Sign up is currently disabled.",
          };

        default:
          return {
            success: false,
            error: "sign-up",
            message: "Unable to sign up. Please try again.",
          };
      }
    }

    if (authFlow === "updateUser") {
      return {
        success: false,
        error: "email-confirmation",
        message: "Please check your email for a confirmation link.",
      };
    }

    const session = authData && "session" in authData ? authData.session : null;

    if (!session) {
      return {
        success: false,
        error: "email-confirmation",
        message: "Please check your email for a confirmation link.",
      };
    }

    redirect("/chat");
  } else {
    return {
      success: false,
      error: "validation",
      message: "Please check your information.",
    };
  }
}

export async function signInAnonymously(token: string | null) {
  if (!token) {
    console.error("THE TOKEN IS NOT PRESET FOR THE VEREFICATION.")
    return {
      success: false,
      error: "captcha-failed",
      message: "Verification failed. Please try again.",
    };
  }

  const isHuman = await verifyTurnstile(token, "anon_signin");

  if (!isHuman) {
    console.log("TURNSTILE VALIDATION FAILED, NOT A HUMAN")
    return {
      success: false,
      error: "captcha-failed",
      message: "Verification failed. Please try again.",
    };
  }

  // check for rate-limiting
  const rateLimitResult = await rateLimiterHelper();
  if (rateLimitResult) return rateLimitResult;

  const supabase = await createClient();

  const { error } = await supabase.auth.signInAnonymously();

  if (error) {
    console.error("ANONYMOUS SIGN IN FAILED", error);

    return {
      success: false,
      error: "anon-sign-in",
      message: "Unable to sign in. Please try again.",
    };
  }

  redirect("/chat");
}

export async function resendConfirmationEmail(rawEmail: string) {
  const email = rawEmail.trim().toLowerCase();

  if (!emailSchema.safeParse(email).success) {
    return {
      success: false,
      error: "invalid-email",
      message: "Please enter a valid email address.",
    };
  }

  if (!email) {
    return {
      success: false,
      error: "invalid-email",
      message: "Please enter a valid email address.",
    };
  }

  const rateLimitResult = await rateLimiterHelper(email);
  if (rateLimitResult) return rateLimitResult;

  const supabase = await createClient();
  const origin = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

  const { error } = await supabase.auth.resend({
    type: "signup",
    email,
    options: {
      emailRedirectTo: `${origin}/api/authentication/callback?next=/chat`,
    },
  });

  if (error) {
    console.error("RESEND CONFIRMATION EMAIL FAILED", error);

    if (error.code === "over_email_send_rate_limit") {
      return {
        success: false,
        error: "rate-limited",
        message: "Too many emails sent. Please wait a minute and try again.",
      };
    }

    return {
      success: false,
      error: "resend-confirmation-email",
      message: "Unable to resend confirmation email. Please try again.",
    };
  }

  return {
    success: true,
    message:
      "If an unconfirmed account exists for this email, a confirmation link has been sent.",
  };
}

export async function googleOAuth() {
  const supaBase = await createClient();
  // console.log("TRYING");

  const {
    data: { user },
  } = await supaBase.auth.getUser();

  // console.log("TRYED");
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  const redirectTo = `${siteUrl}/api/authentication/callback?next=/chat`;

  if (user?.is_anonymous) {
    const { data, error } = await supaBase.auth.linkIdentity({
      provider: "google",
      options: { redirectTo },
    });

    if (error) {
      console.error("GOOGLE LINK FAILED", error);
      return { url: null };
    }

    return { url: data.url };
  } else {
    // console.log("REDIRECTING");
    const { data, error } = await supaBase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo },
    });

    if (error) {
      console.error("GOOGLE SIGN-IN FAILED ", error);
      return { url: null };
    }

    return { url: data.url };
  }
}

export async function signOut() {
  const supabase = await createClient();

  const { error } = await supabase.auth.signOut();

  if (error) {
    console.error("SIGN OUT FAILED: ", error);
    return false;
  }

  return true;
}

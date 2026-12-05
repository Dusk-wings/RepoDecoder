import { LoginAuthGuard } from "@/components/loginAuthGurad";
import AppLogo from "@/components/logo";
import React from "react";
import { connection } from "next/server";

export default async function AuthPage({
  children,
}: {
  children: React.ReactNode;
}) {
  await connection();

  return (
    <React.Suspense>
      <LoginAuthGuard>
        <div className="flex min-h-svh flex-col items-center justify-center gap-6 bg-muted p-6 md:p-10">
          <div className="flex w-full max-w-sm flex-col gap-6">
            <AppLogo place="center" />
            {children}
          </div>
        </div>
      </LoginAuthGuard>
    </React.Suspense>
  );
}

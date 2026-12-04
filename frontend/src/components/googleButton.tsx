"use client";

import React from "react";
import { Button } from "./ui/button";
import { GoogleLogoIcon } from "@phosphor-icons/react";
import { Spinner } from "./ui/spinner";
import { googleOAuth } from "@/actions/auth.actions";

interface Props {
  disableActions: () => void;
  enableActions: () => void;
  disabled: boolean;
}

export default function GoogleButton({
  disableActions,
  enableActions,
  disabled,
}: Props) {
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState("");

  React.useEffect(() => {
    const handlePageShow = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      setLoading(false);
      enableActions();
    };

    window.addEventListener("pageshow", handlePageShow);
    return () => window.removeEventListener("pageshow", handlePageShow);
  }, [enableActions]);

  async function GoogleAuth() {
    disableActions();
    setError("");
    setLoading(true);

    try {
      const { url } = await googleOAuth();
      if (!url) throw new Error("OAuth provider did not return a URL");
      window.location.href = url;
    } catch (error) {
      console.error("GOOGLE OAUTH FAILED", error);
      setError("Unable to continue with Google. Please try again.");
      setLoading(false);
      enableActions();
    }
  }

  return (
    <span className="flex flex-col gap-1">
      {error != "" && <p className="text-xs text-error-color">* {error} *</p>}
      <Button
        onClick={GoogleAuth}
        disabled={loading || disabled}
        variant="outline"
        className="p-4 flex gap-2"
      >
        {!loading && (
          <span>
            <GoogleLogoIcon
              size={28}
              // color={theme == "dark" ? "#ebfff2" : "#403f3f"}
              weight="fill"
            />
          </span>
        )}
        <p>
          {loading ? (
            <span className="flex flex-row gap-2 justify-center items-center">
              <Spinner />
              <span>Processing ...</span>
            </span>
          ) : (
            "Continue with Google"
          )}
        </p>
      </Button>
    </span>
  );
}

import { cn } from "cn";

function Branch() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="20"
      height="20"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M7 6v8a4 4 0 0 0 4 4h2a4 4 0 0 0 4-4V9"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="7" cy="5" r="2.5" fill="currentColor" />
      <circle cx="17" cy="7" r="2.5" fill="currentColor" />
      <circle cx="17" cy="19" r="2.5" fill="currentColor" />
    </svg>
  );
}

type place = "left" | "center";

interface Props {
  place: place;
}

export default function AppLogo({ place }: Props) {
  return (
    <div
      className={cn(
        "flex w-full items-center gap-2 self-center font-medium",
        place === "left" ? "justify-start" : "justify-center",
      )}
    >
      <div
        className="flex size-6 items-center justify-center rounded bg-primary text-primary-foreground"
        style={{ boxShadow: "2.5px 2.5px 1px var(--logo-shadow)" }}
      >
        <Branch />
      </div>
      Repo Decoder.
    </div>
  );
}

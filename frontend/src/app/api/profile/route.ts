import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function PATCH(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const fullName =
    typeof body === "object" &&
    body !== null &&
    "fullName" in body &&
    typeof body.fullName === "string"
      ? body.fullName.trim()
      : "";

  if (!fullName || fullName.length > 200) {
    return NextResponse.json(
      { error: "Full name must be between 1 and 200 characters." },
      { status: 400 },
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError) {
    console.error("Unable to authenticate profile update:", userError);
    return NextResponse.json(
      { error: "Unable to verify your session." },
      { status: 401 },
    );
  }

  if (!user) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401 },
    );
  }

  if (user.is_anonymous) {
    return NextResponse.json(
      { error: "Guest profile names are stored locally." },
      { status: 403 },
    );
  }

  const { error: updateError } = await supabase.auth.updateUser({
    data: { full_name: fullName },
  });

  if (updateError) {
    console.error("Unable to update the profile name:", updateError);
    return NextResponse.json(
      { error: "Unable to update your profile name." },
      { status: 500 },
    );
  }

  return NextResponse.json({ fullName });
}

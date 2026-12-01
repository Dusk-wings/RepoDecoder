import { SupabaseClient, User } from "@supabase/supabase-js";

export async function syncProfile(supabase: SupabaseClient, user: User) {
  const meta = user.user_metadata ?? {};
  const provider = user.app_metadata?.provider;

  const { data: existingProfile, error: selectError } = await supabase
    .from("user_profile")
    .select("id, email, full_name, avatar_url")
    .eq("id", user.id)
    .maybeSingle();

  if (selectError) {
    console.error("Failed to check existing profile");
    return;
  }

  if (!existingProfile) {
    const fullNameFromMeta =
      meta.full_name ||
      meta.name ||
      [meta.given_name, meta.family_name].filter(Boolean).join(" ").trim() ||
      null;

    const fullName =
      fullNameFromMeta ||
      (provider === "email" && user.email ? user.email.split("@")[0] : null);

    const avatarUrl = meta.avatar_url || meta.picture || null;

    const { error } = await supabase.from("user_profile").upsert(
      {
        id: user.id,
        user_name: user.email ? user.email.split("@")[0] : String(Math.round(Math.random() * 10000000)),
        full_name: fullName,
        profile_picture: avatarUrl,
      },
      { onConflict: "id", ignoreDuplicates: true },
    );

    if (error) {
      console.error("Failed to sync profile");
    }
  }

  return;
}

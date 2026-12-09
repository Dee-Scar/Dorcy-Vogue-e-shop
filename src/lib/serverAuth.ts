import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export const ADMIN_EMAIL = "dorcyben001@gmail.com";

let adminClient: SupabaseClient | null = null;

/** Service-role client. Server only — never import this from client code. */
export function supabaseAdmin(): SupabaseClient {
  if (!adminClient) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) throw new Error("Supabase server environment variables are missing");
    adminClient = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  }
  return adminClient;
}

/**
 * Verifies the `Authorization: Bearer <access token>` header belongs to the
 * signed-in admin. Returns false for anyone else.
 */
export async function isAdminRequest(req: Request): Promise<boolean> {
  const header = req.headers.get("authorization") || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!token) return false;
  try {
    const { data, error } = await supabaseAdmin().auth.getUser(token);
    return !error && data.user?.email?.toLowerCase() === ADMIN_EMAIL;
  } catch {
    return false;
  }
}

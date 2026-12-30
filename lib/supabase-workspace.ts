import { createClient, SupabaseClient } from "@supabase/supabase-js";

type SavedWorkspace = { team: unknown; savedAt: string | null };
let client: SupabaseClient | null | undefined;

function supabase() {
  if (client !== undefined) return client;
  const url = process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  client = url && serviceKey
    ? createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })
    : null;
  return client;
}

export const cloudWorkspaceConfigured = () => Boolean(supabase() && process.env.SUPABASE_WORKSPACE_ID);

export async function readCloudWorkspace(): Promise<SavedWorkspace | null> {
  const db = supabase(), id = process.env.SUPABASE_WORKSPACE_ID;
  if (!db || !id) return null;
  const { data, error } = await db.from("team_workspaces").select("data,updated_at").eq("id", id).maybeSingle();
  if (error) throw error;
  return data ? { team: data.data, savedAt: data.updated_at } : null;
}

export async function writeCloudWorkspace(team: unknown, savedAt: string) {
  const db = supabase(), id = process.env.SUPABASE_WORKSPACE_ID;
  if (!db || !id) return false;
  const { error } = await db.from("team_workspaces").upsert({ id, data: team, updated_at: savedAt });
  if (error) throw error;
  return true;
}

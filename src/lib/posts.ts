import { createAnonClient, createServiceClient } from "./supabase/server";
import type { Post, PostStatus } from "@/types";

function mapPost(row: Record<string, unknown>): Post {
  return {
    id: row.id as string,
    slug: row.slug as string,
    title: row.title as string,
    content: (row.content as Record<string, unknown>) ?? {},
    excerpt: (row.excerpt as string) ?? "",
    status: row.status as PostStatus,
    created_at: row.created_at as string,
    updated_at: row.updated_at as string,
    published_at: (row.published_at as string) ?? null,
  };
}

export async function getPublishedPosts(): Promise<Post[]> {
  const supabase = createAnonClient();
  const { data, error } = await supabase
    .from("posts")
    .select("*")
    .eq("status", "published")
    .order("published_at", { ascending: false });
  if (error) throw error;
  return (data ?? []).map(mapPost);
}

export async function getPostBySlug(slug: string): Promise<Post | null> {
  const supabase = createAnonClient();
  const { data, error } = await supabase
    .from("posts")
    .select("*")
    .eq("slug", slug)
    .eq("status", "published")
    .maybeSingle();
  if (error) throw error;
  return data ? mapPost(data) : null;
}

export async function getAllPostsAdmin(): Promise<Post[]> {
  const supabase = createServiceClient();
  const { data, error } = await supabase
    .from("posts")
    .select("*")
    .order("updated_at", { ascending: false });
  if (error) throw error;
  return (data ?? []).map(mapPost);
}

export interface GetPostsAdminOptions {
  search?: string;
  status?: string;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
  page?: number;
  limit?: number;
}

export async function getPostsAdminPaginated(options: GetPostsAdminOptions = {}): Promise<{ posts: Post[]; total: number }> {
  const supabase = createServiceClient();
  let query = supabase
    .from("posts")
    .select("*", { count: "exact" });

  if (options.status && options.status !== "all") {
    query = query.eq("status", options.status);
  }

  if (options.search) {
    const s = `%${options.search}%`;
    query = query.or(`title.ilike.${s},slug.ilike.${s},excerpt.ilike.${s}`);
  }

  const sortBy = options.sortBy || "updated_at";
  const sortOrder = options.sortOrder || "desc";
  query = query.order(sortBy, { ascending: sortOrder === "asc" });

  if (options.page && options.limit) {
    const from = (options.page - 1) * options.limit;
    const to = from + options.limit - 1;
    query = query.range(from, to);
  }

  const { data, count, error } = await query;
  if (error) throw error;

  return {
    posts: (data ?? []).map(mapPost),
    total: count ?? 0,
  };
}


export async function getPostByIdAdmin(id: string): Promise<Post | null> {
  const supabase = createServiceClient();
  const { data, error } = await supabase
    .from("posts")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return data ? mapPost(data) : null;
}

export function parseOptionalIsoDate(
  value: unknown,
): { ok: true; value: string | null | undefined } | { ok: false } {
  if (value === undefined) return { ok: true, value: undefined };
  if (value === null || value === "") return { ok: true, value: null };
  const d = new Date(String(value));
  if (Number.isNaN(d.getTime())) return { ok: false };
  return { ok: true, value: d.toISOString() };
}

export async function createPost(input: {
  title: string;
  content: Record<string, unknown>;
  excerpt?: string;
  status: PostStatus;
  slug?: string;
  published_at?: string | null;
  created_at?: string;
}): Promise<Post> {
  const supabase = createServiceClient();
  const now = new Date().toISOString();
  const row: Record<string, unknown> = {
    title: input.title,
    content: input.content,
    excerpt: input.excerpt ?? "",
    status: input.status,
    slug: input.slug,
    published_at:
      input.published_at !== undefined
        ? input.published_at
        : input.status === "published"
          ? now
          : null,
  };
  if (input.created_at) {
    row.created_at = input.created_at;
  }
  const { data, error } = await supabase
    .from("posts")
    .insert(row)
    .select()
    .single();
  if (error) throw error;
  return mapPost(data);
}

export async function updatePost(
  id: string,
  input: Partial<{
    title: string;
    content: Record<string, unknown>;
    excerpt: string;
    status: PostStatus;
    slug: string;
    published_at: string | null;
    created_at: string;
  }>,
): Promise<Post> {
  const supabase = createServiceClient();
  const patch: Record<string, unknown> = { ...input };
  if (input.status === "published" && input.published_at === undefined) {
    const existing = await getPostByIdAdmin(id);
    if (existing && !existing.published_at) {
      patch.published_at = new Date().toISOString();
    }
  }
  const { data, error } = await supabase
    .from("posts")
    .update(patch)
    .eq("id", id)
    .select()
    .single();
  if (error) throw error;
  return mapPost(data);
}

export async function deletePost(id: string): Promise<void> {
  const supabase = createServiceClient();
  const { error } = await supabase.from("posts").delete().eq("id", id);
  if (error) throw error;
}

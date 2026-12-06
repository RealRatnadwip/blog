import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import {
  createPost,
  getAllPostsAdmin,
  getPostsAdminPaginated,
  parseOptionalIsoDate,
} from "@/lib/posts";
import { generateSlug } from "@/lib/slug";
import type { PostStatus } from "@/types";

export async function GET(request: Request) {
  try {
    await requireAdmin();
    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search") || undefined;
    const status = searchParams.get("status") || undefined;
    const sortBy = searchParams.get("sortBy") || undefined;
    const sortOrder = (searchParams.get("sortOrder") as "asc" | "desc") || undefined;
    const pageVal = searchParams.get("page");
    const limitVal = searchParams.get("limit");
    const page = pageVal ? parseInt(pageVal, 10) : undefined;
    const limit = limitVal ? parseInt(limitVal, 10) : undefined;

    if (page !== undefined || limit !== undefined) {
      const result = await getPostsAdminPaginated({
        search,
        status,
        sortBy,
        sortOrder,
        page: page || 1,
        limit: limit || 10,
      });
      return NextResponse.json(result);
    }

    const posts = await getAllPostsAdmin();
    return NextResponse.json(posts);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Unauthorized";
    return NextResponse.json({ error: msg }, { status: 401 });
  }
}

export async function POST(request: Request) {
  try {
    await requireAdmin();
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const payload = body as Record<string, unknown>;
  const title = String(payload.title ?? "").trim();
  if (!title) {
    return NextResponse.json({ error: "Title required" }, { status: 400 });
  }

  const status = (payload.status ?? "draft") as PostStatus;
  const validStatuses: PostStatus[] = [
    "draft",
    "published",
    "archived",
    "private",
    "unlinked",
  ];
  if (!validStatuses.includes(status)) {
    return NextResponse.json({ error: "Invalid status" }, { status: 400 });
  }

  const slug = String(payload.slug ?? "").trim() || generateSlug();
  const content =
    typeof payload.content === "object" && payload.content !== null
      ? (payload.content as Record<string, unknown>)
      : {};

  const publishedAt = parseOptionalIsoDate(payload.published_at);
  if (!publishedAt.ok) {
    return NextResponse.json({ error: "Invalid published_at date" }, { status: 400 });
  }
  const createdAt = parseOptionalIsoDate(payload.created_at);
  if (!createdAt.ok) {
    return NextResponse.json({ error: "Invalid created_at date" }, { status: 400 });
  }

  try {
    const post = await createPost({
      title,
      content,
      excerpt: String(payload.excerpt ?? ""),
      status,
      slug,
      published_at: publishedAt.value,
      created_at: createdAt.value ?? undefined,
    });
    return NextResponse.json(post, { status: 201 });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Failed to create post";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

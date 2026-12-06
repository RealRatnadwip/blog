import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { createServiceClient } from "@/lib/supabase/server";

export async function GET() {
  try {
    await requireAdmin();
    const supabase = createServiceClient();

    // Fetch posts statuses
    const { data: postsData, error: postsError } = await supabase
      .from("posts")
      .select("status");

    if (postsError) throw postsError;

    // Fetch media sizes
    const { data: mediaData, error: mediaError } = await supabase
      .from("media_assets")
      .select("size_bytes");

    if (mediaError) throw mediaError;

    const stats = {
      posts: {
        total: postsData?.length ?? 0,
        published: postsData?.filter((p) => p.status === "published").length ?? 0,
        draft: postsData?.filter((p) => p.status === "draft").length ?? 0,
        archived: postsData?.filter((p) => p.status === "archived").length ?? 0,
        private: postsData?.filter((p) => p.status === "private").length ?? 0,
        unlinked: postsData?.filter((p) => p.status === "unlinked").length ?? 0,
      },
      media: {
        totalCount: mediaData?.length ?? 0,
        totalSize: mediaData?.reduce((acc, curr) => acc + (curr.size_bytes || 0), 0) ?? 0,
      },
    };

    return NextResponse.json(stats);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Failed to load stats";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

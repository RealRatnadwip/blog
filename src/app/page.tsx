import { DesktopClient } from "@/components/desktop/DesktopClient";
import { getPublishedPosts } from "@/lib/posts";
import { getPublicMedia } from "@/lib/media";
import { safePublicQuery } from "@/lib/supabase/safe-query";

export const revalidate = 60;

export default async function HomePage() {
  const postsResult = await safePublicQuery([], () => getPublishedPosts());
  const mediaResult = await safePublicQuery([], () => getPublicMedia());

  const posts = postsResult.data.map((p) => ({
    slug: p.slug,
    title: p.title,
    excerpt: p.excerpt,
    published_at: p.published_at,
  }));

  const media = mediaResult.data.map((m) => ({
    id: m.id,
    public_path: m.public_path,
    media_type: m.media_type,
    mime_type: m.mime_type,
  }));

  let dbWarning: string | null = null;
  if (!postsResult.ok) {
    dbWarning = postsResult.error;
  } else if (!mediaResult.ok) {
    dbWarning = mediaResult.error;
  }

  return (
    <DesktopClient
      initialPosts={posts}
      initialMedia={media}
      initialWarning={dbWarning}
    />
  );
}


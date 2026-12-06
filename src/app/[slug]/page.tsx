import { DesktopClient } from "@/components/desktop/DesktopClient";
import { getPostBySlug, getPublishedPosts } from "@/lib/posts";
import { getPublicMedia } from "@/lib/media";
import { safePublicQuery } from "@/lib/supabase/safe-query";
import { notFound } from "next/navigation";
import type { Metadata } from "next";

type Props = { params: Promise<{ slug: string }> };

export const revalidate = 60;

export async function generateStaticParams() {
  try {
    const posts = await getPublishedPosts();
    return posts.map((post) => ({
      slug: post.slug,
    }));
  } catch (err) {
    console.error("generateStaticParams error:", err);
    return [];
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const post = await getPostBySlug(slug);
  if (!post) return { title: "Not found" };
  return {
    title: post.title,
    description: post.excerpt || undefined,
  };
}

export default async function PostPage({ params }: Props) {
  const { slug } = await params;
  const post = await getPostBySlug(slug);
  if (!post) notFound();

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
      initialSlug={slug}
      initialPostTitle={post.title}
      initialPosts={posts}
      initialMedia={media}
      initialWarning={dbWarning}
      initialPost={post}
    />
  );
}


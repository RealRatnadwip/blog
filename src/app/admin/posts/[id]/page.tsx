import { notFound } from "next/navigation";
import { PostForm } from "@/components/admin/PostForm";
import { getPostByIdAdmin } from "@/lib/posts";

type Props = { params: Promise<{ id: string }> };

export default async function EditPostPage({ params }: Props) {
  const { id } = await params;
  const post = await getPostByIdAdmin(id);
  if (!post) notFound();
  return (
    <div className="admin-main">
      <div className="admin-page-content">
        <div className="admin-page-header">
          <div>
            <h1>Edit post</h1>
            <p className="admin-page-subtitle">Modify title, content, or publication status.</p>
          </div>
        </div>
        <PostForm post={post} />
      </div>
    </div>
  );
}

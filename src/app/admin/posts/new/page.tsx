import { PostForm } from "@/components/admin/PostForm";

export default function NewPostPage() {
  return (
    <div className="admin-main">
      <div className="admin-page-content">
        <div className="admin-page-header">
          <div>
            <h1>New post</h1>
            <p className="admin-page-subtitle">Draft a new post for your publication.</p>
          </div>
        </div>
        <PostForm />
      </div>
    </div>
  );
}

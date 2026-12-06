"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { RichEditor } from "./RichEditor";
import type { Post, PostStatus } from "@/types";

const STATUSES: { value: PostStatus; label: string }[] = [
  { value: "draft", label: "Draft" },
  { value: "published", label: "Published" },
  { value: "archived", label: "Archived" },
  { value: "private", label: "Private" },
  { value: "unlinked", label: "Unlinked" },
];

function toDateTimeLocal(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function fromDateTimeLocal(val: string): string | null {
  if (!val) return null;
  const d = new Date(val);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

type Props = {
  post?: Post;
};

export function PostForm({ post }: Props) {
  const router = useRouter();
  const [title, setTitle] = useState(post?.title ?? "");
  const [excerpt, setExcerpt] = useState(post?.excerpt ?? "");
  const [slug, setSlug] = useState(post?.slug ?? "");
  const [status, setStatus] = useState<PostStatus>(post?.status ?? "draft");
  const [publishedAt, setPublishedAt] = useState(
    toDateTimeLocal(post?.published_at),
  );
  const [createdAt, setCreatedAt] = useState(
    toDateTimeLocal(post?.created_at),
  );
  const [content, setContent] = useState<Record<string, unknown>>(
    post?.content ?? { type: "doc", content: [] },
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function save() {
    setSaving(true);
    setError("");
    try {
      const body: Record<string, unknown> = {
        title,
        excerpt,
        slug,
        status,
        content,
      };
      if (publishedAt) {
        body.published_at = fromDateTimeLocal(publishedAt);
      } else if (post) {
        body.published_at = null;
      }
      if (createdAt) {
        body.created_at = fromDateTimeLocal(createdAt);
      }
      const res = post
        ? await fetch(`/api/posts/${post.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
          })
        : await fetch("/api/posts", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
          });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Save failed");
      router.push("/admin");
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="admin-form-container">
      <div className="admin-form-main">
        {error && <p className="media-upload-error">{error}</p>}
        <div className="admin-form-group">
          <label htmlFor="post-title">Title</label>
          <input
            id="post-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Enter post title..."
          />
        </div>
        <div className="admin-form-group">
          <label htmlFor="post-excerpt">Excerpt</label>
          <textarea
            id="post-excerpt"
            value={excerpt}
            onChange={(e) => setExcerpt(e.target.value)}
            rows={3}
            placeholder="Brief summary of this post..."
          />
        </div>
        <div className="admin-form-group">
          <label>Content</label>
          <RichEditor content={content} onChange={setContent} />
        </div>
      </div>

      <div className="admin-form-sidebar">
        <div className="admin-form-panel">
          <div className="admin-form-group">
            <label htmlFor="post-status">Status</label>
            <select
              id="post-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as PostStatus)}
            >
              {STATUSES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>
          <div className="admin-form-group">
            <label htmlFor="post-slug">Slug (URL Path)</label>
            <input
              id="post-slug"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              placeholder="auto-generated if empty"
            />
          </div>
          <div className="admin-form-group">
            <label htmlFor="post-published-at">Publish Date</label>
            <input
              id="post-published-at"
              type="datetime-local"
              value={publishedAt}
              onChange={(e) => setPublishedAt(e.target.value)}
            />
            {publishedAt && (
              <button
                type="button"
                className="admin-btn"
                style={{ marginTop: "6px", fontSize: "12px", padding: "4px 8px" }}
                onClick={() => setPublishedAt("")}
              >
                Clear publish date
              </button>
            )}
          </div>
          <div className="admin-form-group">
            <label htmlFor="post-created-at">Created Date</label>
            <input
              id="post-created-at"
              type="datetime-local"
              value={createdAt}
              onChange={(e) => setCreatedAt(e.target.value)}
            />
          </div>
        </div>

        <div className="admin-form-panel" style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
          <button
            type="button"
            className="admin-btn primary"
            style={{ width: "100%" }}
            disabled={saving || !title.trim()}
            onClick={save}
          >
            {saving ? "Saving…" : "Save post"}
          </button>
          <button
            type="button"
            className="admin-btn"
            style={{ width: "100%" }}
            onClick={() => router.back()}
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}

"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { MediaManager } from "@/components/admin/MediaManager";
import type { Post } from "@/types";

interface Stats {
  posts: {
    total: number;
    published: number;
    draft: number;
    archived: number;
    private: number;
    unlinked: number;
  };
  media: {
    totalCount: number;
    totalSize: number;
  };
}

function formatBytes(bytes: number, decimals = 2) {
  if (!bytes) return "0 Bytes";
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ["Bytes", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(dm))} ${sizes[i]}`;
}

export default function AdminDashboard() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<"dashboard" | "posts" | "media">("dashboard");

  // Posts State
  const [posts, setPosts] = useState<Post[]>([]);
  const [totalPosts, setTotalPosts] = useState(0);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sortBy, setSortBy] = useState("updated_at");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [selectedPostIds, setSelectedPostIds] = useState<string[]>([]);

  // Stats State
  const [stats, setStats] = useState<Stats | null>(null);
  const [statsLoading, setStatsLoading] = useState(false);

  // Recent activity (for dashboard)
  const [recentPosts, setRecentPosts] = useState<Post[]>([]);
  const [recentMedia, setRecentMedia] = useState<any[]>([]);

  // Fetch posts with pagination, sorting & filtering
  async function fetchPosts() {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search) params.append("search", search);
      if (statusFilter !== "all") params.append("status", statusFilter);
      params.append("sortBy", sortBy);
      params.append("sortOrder", sortOrder);
      params.append("page", String(page));
      params.append("limit", String(limit));

      const res = await fetch(`/api/posts?${params.toString()}`);
      const data = await res.json();
      if (res.ok) {
        setPosts(data.posts ?? []);
        setTotalPosts(data.total ?? 0);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  // Fetch statistics & recent activities
  async function fetchStats() {
    setStatsLoading(true);
    try {
      const statsRes = await fetch("/api/admin/stats");
      if (statsRes.ok) {
        const statsData = await statsRes.json();
        setStats(statsData);
      }

      // Fetch first 5 posts for recent view
      const postsRes = await fetch("/api/posts?page=1&limit=5&sortBy=updated_at&sortOrder=desc");
      if (postsRes.ok) {
        const postsData = await postsRes.json();
        setRecentPosts(postsData.posts ?? []);
      }

      // Fetch media library to get top uploads
      const mediaRes = await fetch("/api/media");
      if (mediaRes.ok) {
        const mediaData = await mediaRes.json();
        if (Array.isArray(mediaData)) {
          setRecentMedia(mediaData.slice(0, 5));
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      setStatsLoading(false);
    }
  }

  // Effect for posts tab search/filter/pagination changes
  useEffect(() => {
    if (activeTab === "posts") {
      const delayDebounce = setTimeout(() => {
        fetchPosts();
      }, 300);
      return () => clearTimeout(delayDebounce);
    }
  }, [search, statusFilter, sortBy, sortOrder, page, limit, activeTab]);

  // Effect for dashboard load
  useEffect(() => {
    if (activeTab === "dashboard") {
      fetchStats();
    }
  }, [activeTab]);

  // Reset page when search or filter changes
  useEffect(() => {
    setPage(1);
    setSelectedPostIds([]);
  }, [search, statusFilter]);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/admin/login");
  }

  async function remove(id: string) {
    if (!confirm("Delete this post permanently?")) return;
    await fetch(`/api/posts/${id}`, { method: "DELETE" });
    setPosts((p) => p.filter((x) => x.id !== id));
    setTotalPosts((t) => t - 1);
    if (activeTab === "dashboard") fetchStats();
  }

  async function setStatus(id: string, status: Post["status"]) {
    const res = await fetch(`/api/posts/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    const updated = await res.json();
    if (res.ok) {
      setPosts((p) => p.map((x) => (x.id === id ? updated : x)));
      if (activeTab === "dashboard") fetchStats();
    }
  }

  // Bulk Actions
  function toggleSelectPost(id: string) {
    setSelectedPostIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }

  function toggleSelectAll() {
    if (selectedPostIds.length === posts.length) {
      setSelectedPostIds([]);
    } else {
      setSelectedPostIds(posts.map((p) => p.id));
    }
  }

  async function bulkDelete() {
    if (!confirm(`Are you sure you want to permanently delete ${selectedPostIds.length} posts?`)) return;
    try {
      await Promise.all(
        selectedPostIds.map((id) =>
          fetch(`/api/posts/${id}`, { method: "DELETE" }),
        ),
      );
      setSelectedPostIds([]);
      fetchPosts();
      if (activeTab === "dashboard") fetchStats();
    } catch (e) {
      alert("Failed to delete some posts");
    }
  }

  async function bulkSetStatus(status: Post["status"]) {
    if (!confirm(`Change status of ${selectedPostIds.length} posts to ${status}?`)) return;
    try {
      await Promise.all(
        selectedPostIds.map((id) =>
          fetch(`/api/posts/${id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ status }),
          }),
        ),
      );
      setSelectedPostIds([]);
      fetchPosts();
      if (activeTab === "dashboard") fetchStats();
    } catch (e) {
      alert("Failed to update status for some posts");
    }
  }

  const totalPages = Math.ceil(totalPosts / limit);

  return (
    <>
      {/* Sidebar Navigation */}
      <aside className="admin-sidebar">
        <div>
          <div className="admin-sidebar-header">
            <div className="admin-sidebar-logo">
              Ratnadwip <span>CMS</span>
            </div>
          </div>
          <nav className="admin-sidebar-nav">
            <button
              type="button"
              className={`admin-sidebar-link ${activeTab === "dashboard" ? "active" : ""}`}
              onClick={() => setActiveTab("dashboard")}
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/></svg>
              Dashboard
            </button>
            <button
              type="button"
              className={`admin-sidebar-link ${activeTab === "posts" ? "active" : ""}`}
              onClick={() => setActiveTab("posts")}
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><line x1="10" y1="9" x2="8" y2="9"/></svg>
              Posts List
            </button>
            <button
              type="button"
              className={`admin-sidebar-link ${activeTab === "media" ? "active" : ""}`}
              onClick={() => setActiveTab("media")}
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>
              Media Library
            </button>
          </nav>
        </div>

        <div className="admin-sidebar-footer">
          <div className="admin-sidebar-user">
            <div className="admin-sidebar-user-avatar">RS</div>
            <div className="admin-sidebar-user-name">Ratnadwip</div>
          </div>
          <button
            type="button"
            className="admin-sidebar-logout"
            onClick={logout}
            title="Log out"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <section className="admin-main">
        {activeTab === "dashboard" && (
          <div className="admin-page-content">
            <div className="admin-page-header">
              <div>
                <h1>Dashboard</h1>
                <p className="admin-page-subtitle">Welcome back. Here is your blog overview.</p>
              </div>
              <div>
                <Link href="/admin/posts/new" className="admin-btn primary">
                  + New post
                </Link>
              </div>
            </div>

            {statsLoading && !stats ? (
              <p>Loading stats…</p>
            ) : (
              <>
                {/* Stats Cards Grid */}
                <div className="admin-stats-grid">
                  <div className="admin-stat-card">
                    <div className="admin-stat-icon posts">
                      <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><line x1="10" y1="9" x2="8" y2="9"/></svg>
                    </div>
                    <div className="admin-stat-icon-spacer" style={{ width: '4px' }}></div>
                    <div className="admin-stat-info">
                      <span className="admin-stat-label">Total Posts</span>
                      <span className="admin-stat-value">{stats?.posts.total ?? 0}</span>
                    </div>
                  </div>
                  <div className="admin-stat-card">
                    <div className="admin-stat-icon published">
                      <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
                    </div>
                    <div className="admin-stat-icon-spacer" style={{ width: '4px' }}></div>
                    <div className="admin-stat-info">
                      <span className="admin-stat-label">Published</span>
                      <span className="admin-stat-value">{stats?.posts.published ?? 0}</span>
                    </div>
                  </div>
                  <div className="admin-stat-card">
                    <div className="admin-stat-icon drafts">
                      <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 1 1 3 3L12 15l-4 1 1-4z"/></svg>
                    </div>
                    <div className="admin-stat-icon-spacer" style={{ width: '4px' }}></div>
                    <div className="admin-stat-info">
                      <span className="admin-stat-label">Drafts</span>
                      <span className="admin-stat-value">{stats?.posts.draft ?? 0}</span>
                    </div>
                  </div>
                  <div className="admin-stat-card">
                    <div className="admin-stat-icon media">
                      <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>
                    </div>
                    <div className="admin-stat-icon-spacer" style={{ width: '4px' }}></div>
                    <div className="admin-stat-info">
                      <span className="admin-stat-label">Media Size</span>
                      <span className="admin-stat-value" style={{ fontSize: "18px", marginTop: "6px" }}>
                        {formatBytes(stats?.media.totalSize ?? 0)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Recent Activities */}
                <div className="admin-activity-grid">
                  <div className="admin-card">
                    <div className="admin-card-header">
                      <h2>Recent Posts</h2>
                      <Link href="#" onClick={(e) => { e.preventDefault(); setActiveTab("posts"); }} className="admin-btn sm">
                        View all
                      </Link>
                    </div>
                    <div className="admin-recent-list">
                      {recentPosts.length === 0 ? (
                        <p className="admin-page-subtitle">No posts found.</p>
                      ) : (
                        recentPosts.map((post) => (
                          <div key={post.id} className="admin-recent-item">
                            <div className="admin-recent-item-info">
                              <Link href={`/admin/posts/${post.id}`} className="admin-recent-item-title">
                                {post.title}
                              </Link>
                              <span className="admin-recent-item-meta">
                                <code>/{post.slug}</code> • Updated {new Date(post.updated_at).toLocaleDateString()}
                              </span>
                            </div>
                            <span className={`admin-status-badge ${post.status}`}>
                              {post.status}
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  <div className="admin-card">
                    <div className="admin-card-header">
                      <h2>Recent Uploads</h2>
                      <Link href="#" onClick={(e) => { e.preventDefault(); setActiveTab("media"); }} className="admin-btn sm">
                        Manage media
                      </Link>
                    </div>
                    <div className="admin-recent-list">
                      {recentMedia.length === 0 ? (
                        <p className="admin-page-subtitle">No media assets found.</p>
                      ) : (
                        recentMedia.map((asset) => (
                          <div key={asset.id} className="admin-recent-item" style={{ gap: "12px" }}>
                            <div style={{ display: "flex", alignItems: "center", gap: "10px", minWidth: 0, flex: 1 }}>
                              <div style={{ width: "36px", height: "36px", borderRadius: "6px", overflow: "hidden", background: "#000", flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
                                {asset.media_type === "image" ? (
                                  <img src={asset.public_path} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                                ) : (
                                  <span style={{ fontSize: "16px" }}>🎥</span>
                                )}
                              </div>
                              <div style={{ display: "flex", flexDirection: "column", minWidth: 0, flex: 1 }}>
                                <span className="admin-recent-item-title" style={{ fontSize: "13px" }} title={asset.storage_key}>
                                  {asset.storage_key}
                                </span>
                                <span className="admin-recent-item-meta">
                                  {formatBytes(asset.size_bytes)}
                                </span>
                              </div>
                            </div>
                            <button
                              type="button"
                              className="admin-btn sm"
                              onClick={() => {
                                navigator.clipboard.writeText(asset.public_path);
                                alert("Link copied!");
                              }}
                            >
                              📋
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        )}

        {activeTab === "posts" && (
          <div className="admin-page-content">
            <div className="admin-page-header">
              <div>
                <h1>Manage Posts</h1>
                <p className="admin-page-subtitle">Search, filter, and modify your publications.</p>
              </div>
              <div>
                <Link href="/admin/posts/new" className="admin-btn primary">
                  + New post
                </Link>
              </div>
            </div>

            {/* Controls Bar */}
            <div className="admin-controls-bar">
              <div className="admin-controls">
                <div className="admin-search-input-wrapper">
                  <span className="admin-search-icon">🔍</span>
                  <input
                    type="text"
                    placeholder="Search posts..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>
                <select
                  className="admin-select"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                >
                  <option value="all">All Statuses</option>
                  <option value="published">Published</option>
                  <option value="draft">Draft</option>
                  <option value="archived">Archived</option>
                  <option value="private">Private</option>
                  <option value="unlinked">Unlinked</option>
                </select>
                <select
                  className="admin-select"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                >
                  <option value="updated_at">Sort by Updated</option>
                  <option value="created_at">Sort by Created</option>
                  <option value="title">Sort by Title</option>
                </select>
                <select
                  className="admin-select"
                  value={sortOrder}
                  onChange={(e) => setSortOrder(e.target.value as "asc" | "desc")}
                >
                  <option value="desc">Descending</option>
                  <option value="asc">Ascending</option>
                </select>
              </div>
            </div>

            {/* Bulk Actions Bar */}
            {selectedPostIds.length > 0 && (
              <div className="admin-bulk-bar">
                <span className="admin-bulk-label">
                  {selectedPostIds.length} posts selected
                </span>
                <button type="button" className="admin-btn sm danger" onClick={bulkDelete}>
                  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ marginRight: '6px' }}><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/></svg>
                  Delete permanently
                </button>
                <button type="button" className="admin-btn sm" onClick={() => bulkSetStatus("published")}>
                  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ marginRight: '6px' }}><polyline points="20 6 9 17 4 12"/></svg>
                  Publish
                </button>
                <button type="button" className="admin-btn sm" onClick={() => bulkSetStatus("draft")}>
                  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ marginRight: '6px' }}><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 1 1 3 3L12 15l-4 1 1-4z"/></svg>
                  Move to Drafts
                </button>
                <button type="button" className="admin-btn sm" onClick={() => bulkSetStatus("archived")}>
                  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ marginRight: '6px' }}><polyline points="21 8 21 21 3 21 3 8"/><rect x="1" y="3" width="22" height="5"/><line x1="10" y1="12" x2="14" y2="12"/></svg>
                  Archive
                </button>
              </div>
            )}

            {/* Posts Table */}
            <div className="admin-table-container">
              {loading ? (
                <div style={{ padding: "32px", textAlign: "center" }}>Loading posts…</div>
              ) : posts.length === 0 ? (
                <div style={{ padding: "48px", textAlign: "center", color: "var(--admin-text-muted)" }}>
                  No posts match your filters.
                </div>
              ) : (
                <>
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th className="admin-table-checkbox">
                          <input
                            type="checkbox"
                            checked={selectedPostIds.length === posts.length}
                            onChange={toggleSelectAll}
                          />
                        </th>
                        <th>Title</th>
                        <th>Slug</th>
                        <th>Status</th>
                        <th>Updated At</th>
                        <th style={{ textAlign: "right" }}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {posts.map((post) => (
                        <tr key={post.id}>
                          <td className="admin-table-checkbox">
                            <input
                              type="checkbox"
                              checked={selectedPostIds.includes(post.id)}
                              onChange={() => toggleSelectPost(post.id)}
                            />
                          </td>
                          <td>
                            <strong style={{ color: "#fff" }}>{post.title}</strong>
                          </td>
                          <td>
                            <code>/{post.slug}</code>
                          </td>
                          <td>
                            <span className={`admin-status-badge ${post.status}`}>
                              {post.status}
                            </span>
                          </td>
                          <td>
                            {new Date(post.updated_at).toLocaleString()}
                          </td>
                          <td>
                            <div className="admin-table-row-actions">
                              <Link href={`/admin/posts/${post.id}`} className="admin-btn sm">
                                Edit
                              </Link>
                              {post.status !== "published" && (
                                <button
                                  type="button"
                                  className="admin-btn sm"
                                  onClick={() => setStatus(post.id, "published")}
                                >
                                  Publish
                                </button>
                              )}
                              {post.status !== "draft" && (
                                <button
                                  type="button"
                                  className="admin-btn sm"
                                  onClick={() => setStatus(post.id, "draft")}
                                >
                                  Draft
                                </button>
                              )}
                              <button
                                type="button"
                                className="admin-btn sm danger"
                                onClick={() => remove(post.id)}
                              >
                                Delete
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  {/* Pagination Footer */}
                  {totalPages > 1 && (
                    <div className="admin-pagination">
                      <span className="admin-pagination-info">
                        Showing page {page} of {totalPages} ({totalPosts} total posts)
                      </span>
                      <div className="admin-pagination-controls">
                        <button
                          type="button"
                          className="admin-btn sm"
                          disabled={page === 1}
                          onClick={() => setPage((p) => p - 1)}
                        >
                          <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ marginRight: '4px' }}><polyline points="15 18 9 12 15 6"/></svg>
                          Prev
                        </button>
                        {Array.from({ length: totalPages }).map((_, i) => (
                          <button
                            key={i}
                            type="button"
                            className={`admin-btn sm ${page === i + 1 ? "primary" : ""}`}
                            onClick={() => setPage(i + 1)}
                          >
                            {i + 1}
                          </button>
                        ))}
                        <button
                          type="button"
                          className="admin-btn sm"
                          disabled={page === totalPages}
                          onClick={() => setPage((p) => p + 1)}
                        >
                          Next
                          <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ marginLeft: '4px' }}><polyline points="9 18 15 12 9 6"/></svg>
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        )}

        {activeTab === "media" && (
          <div className="admin-page-content">
            <div className="admin-page-header">
              <div>
                <h1>Media Library</h1>
                <p className="admin-page-subtitle">Upload and organize images or videos.</p>
              </div>
            </div>
            <MediaManager />
          </div>
        )}
      </section>
    </>
  );
}

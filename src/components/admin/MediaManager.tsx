"use client";

import { useEffect, useState, useRef } from "react";
import imageCompression from "browser-image-compression";
import type { MediaAsset } from "@/types";

function formatBytes(bytes: number, decimals = 2) {
  if (!bytes) return "0 Bytes";
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ["Bytes", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(dm))} ${sizes[i]}`;
}

interface UploadQueueItem {
  id: string;
  filename: string;
  status: "uploading" | "completed" | "error";
  error?: string;
}

interface MediaManagerProps {
  onSelect?: (assets: { url: string; type: "image" | "video" }[]) => void;
  multiple?: boolean;
  onClose?: () => void;
  defaultFilter?: "all" | "image" | "video";
}

export function MediaManager({ onSelect, multiple = false, onClose, defaultFilter = "all" }: MediaManagerProps) {
  const [assets, setAssets] = useState<MediaAsset[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploadQueue, setUploadQueue] = useState<UploadQueueItem[]>([]);
  const [uploadError, setUploadError] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | "image" | "video">(defaultFilter);
  const [searchQuery, setSearchQuery] = useState("");
  const [dragActive, setDragActive] = useState(false);
  const [selectedAssetIds, setSelectedAssetIds] = useState<string[]>([]);
  const [activeDetailAsset, setActiveDetailAsset] = useState<MediaAsset | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetchMedia();
  }, []);

  async function fetchMedia() {
    setLoading(true);
    try {
      const res = await fetch("/api/media");
      if (!res.ok) throw new Error("Failed to fetch media assets");
      const data = await res.json();
      if (Array.isArray(data)) {
        setAssets(data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  async function uploadFiles(files: FileList) {
    setUploadError("");
    const newItems: UploadQueueItem[] = Array.from(files).map((file, idx) => ({
      id: `${Date.now()}-${idx}`,
      filename: file.name,
      status: "uploading",
    }));

    setUploadQueue((prev) => [...prev, ...newItems]);

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const queueItem = newItems[i];

      try {
        const isImage = file.type.startsWith("image/");
        let payload: Blob = file;

        if (isImage) {
          try {
            payload = await imageCompression(file, {
              maxSizeMB: 1.5,
              maxWidthOrHeight: 1920,
              useWebWorker: true,
              fileType: "image/webp",
            });
          } catch (compressionErr) {
            console.error("Compression failed, uploading original file", compressionErr);
          }
        }

        const form = new FormData();
        form.append("file", payload, isImage ? "upload.webp" : file.name);

        const res = await fetch("/api/media/upload", {
          method: "POST",
          body: form,
        });

        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? "Upload failed");

        setUploadQueue((prev) =>
          prev.map((item) =>
            item.id === queueItem.id ? { ...item, status: "completed" } : item,
          ),
        );
      } catch (err) {
        const errMsg = err instanceof Error ? err.message : "Upload failed";
        setUploadQueue((prev) =>
          prev.map((item) =>
            item.id === queueItem.id
              ? { ...item, status: "error", error: errMsg }
              : item,
          ),
        );
        setUploadError(`Failed to upload ${file.name}: ${errMsg}`);
      }
    }

    // Reload files after queue finishes
    await fetchMedia();
  }

  async function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      await uploadFiles(e.dataTransfer.files);
    }
  }

  function handleDrag(e: React.DragEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  }

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    if (e.target.files && e.target.files.length > 0) {
      await uploadFiles(e.target.files);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm("Are you sure you want to delete this media asset permanently?")) return;
    try {
      const res = await fetch(`/api/media/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Delete failed");
      setAssets((prev) => prev.filter((asset) => asset.id !== id));
      setSelectedAssetIds((prev) => prev.filter((x) => x !== id));
      if (activeDetailAsset?.id === id) setActiveDetailAsset(null);
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to delete");
    }
  }

  async function handleBulkDelete() {
    if (!confirm(`Permanently delete all ${selectedAssetIds.length} selected media assets?`)) return;
    try {
      await Promise.all(
        selectedAssetIds.map((id) =>
          fetch(`/api/media/${id}`, { method: "DELETE" }),
        ),
      );
      setAssets((prev) => prev.filter((asset) => !selectedAssetIds.includes(asset.id)));
      setSelectedAssetIds([]);
      setActiveDetailAsset(null);
    } catch (err) {
      alert("Failed to delete some assets");
      fetchMedia();
    }
  }

  async function copyUrl(id: string, url: string, e?: React.MouseEvent) {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch (err) {
      console.error("Failed to copy URL", err);
    }
  }

  function handleCardClick(asset: MediaAsset, e: React.MouseEvent) {
    // If clicking a checkbox, don't open details modal
    if ((e.target as HTMLElement).tagName === "INPUT") return;
    setActiveDetailAsset(asset);
  }

  function handleSelectToggle(id: string, e: React.MouseEvent) {
    e.stopPropagation();
    setSelectedAssetIds((prev) =>
      prev.includes(id)
        ? prev.filter((x) => x !== id)
        : multiple
        ? [...prev, id]
        : [id],
    );
  }

  function handleInsertClick() {
    if (!onSelect) return;
    const selectedAssets = assets
      .filter((asset) => selectedAssetIds.includes(asset.id))
      .map((asset) => ({
        url: asset.public_path,
        type: asset.media_type,
      }));
    onSelect(selectedAssets);
  }

  const filteredAssets = assets
    .filter((asset) => {
      if (filter === "all") return true;
      return asset.media_type === filter;
    })
    .filter((asset) =>
      asset.storage_key.toLowerCase().includes(searchQuery.toLowerCase()),
    );

  const isSelector = !!onSelect;

  return (
    <div className="media-manager">
      {/* Search & Filters */}
      <div className="admin-controls-bar">
        <div className="admin-controls">
          <div className="admin-search-input-wrapper">
            <span className="admin-search-icon">🔍</span>
            <input
              type="text"
              placeholder="Search filename..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <button
            type="button"
            className={`admin-btn sm ${filter === "all" ? "primary" : ""}`}
            onClick={() => setFilter("all")}
          >
            All
          </button>
          <button
            type="button"
            className={`admin-btn sm ${filter === "image" ? "primary" : ""}`}
            onClick={() => setFilter("image")}
          >
            Images
          </button>
          <button
            type="button"
            className={`admin-btn sm ${filter === "video" ? "primary" : ""}`}
            onClick={() => setFilter("video")}
          >
            Videos
          </button>
        </div>
        <div className="admin-controls">
          {selectedAssetIds.length > 0 && (
            <>
               {isSelector ? (
                <button
                  type="button"
                  className="admin-btn sm primary"
                  onClick={handleInsertClick}
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ marginRight: '6px' }}><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/></svg>
                  Insert Selected ({selectedAssetIds.length})
                </button>
              ) : (
                <button
                  type="button"
                  className="admin-btn sm danger"
                  onClick={handleBulkDelete}
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ marginRight: '6px' }}><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/></svg>
                  Delete Selected ({selectedAssetIds.length})
                </button>
              )}
            </>
          )}
          {isSelector && onClose && (
            <button type="button" className="admin-btn sm" onClick={onClose}>
              Cancel
            </button>
          )}
        </div>
      </div>

      {uploadError && <p className="media-upload-error">{uploadError}</p>}

      {/* Uploader Drag Zone */}
      <div
        className={`admin-uploader ${dragActive ? "drag-active" : ""}`}
        onDragEnter={handleDrag}
        onDragOver={handleDrag}
        onDragLeave={handleDrag}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*,video/*"
          multiple
          className="media-file-input"
          onChange={handleFileSelect}
        />
        <div className="admin-uploader-icon">
          <svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ color: 'var(--admin-accent)' }}><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
        </div>
        <p>Drag & Drop files here, or click to browse</p>
        <small>Supports multiple Images and MP4 Videos up to 48MB</small>
      </div>

      {/* Uploading queue list */}
      {uploadQueue.filter((x) => x.status === "uploading").length > 0 && (
        <div className="admin-upload-queue">
          {uploadQueue.map((item) => (
            <div key={item.id} className="admin-upload-queue-item">
              <span className="admin-upload-queue-filename">{item.filename}</span>
              <span className={`admin-upload-queue-status ${item.status}`}>
                {item.status === "uploading" ? "Uploading…" : item.status === "completed" ? "✓ Done" : `✗ Failed: ${item.error}`}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Media Grid */}
      {loading ? (
        <div className="admin-media-grid">
          <div className="skeleton-card" />
          <div className="skeleton-card" />
          <div className="skeleton-card" />
          <div className="skeleton-card" />
        </div>
      ) : filteredAssets.length === 0 ? (
        <p className="media-empty">No media assets found.</p>
      ) : (
        <div className="admin-media-grid">
          {filteredAssets.map((asset) => {
            const isAssetSelected = selectedAssetIds.includes(asset.id);
            return (
              <div
                key={asset.id}
                className={`admin-media-card ${isAssetSelected ? "selected" : ""}`}
                onClick={(e) => handleCardClick(asset, e)}
              >
                {/* Select overlay */}
                <div className="admin-media-card-checkbox">
                  <input
                    type="checkbox"
                    checked={isAssetSelected}
                    onClick={(e) => handleSelectToggle(asset.id, e)}
                    onChange={() => {}}
                  />
                </div>

                <span className={`admin-media-card-type ${asset.media_type}`}>
                  {asset.media_type}
                </span>

                <div className="admin-media-card-preview">
                  {asset.media_type === "image" ? (
                    <img
                      src={asset.public_path}
                      alt={asset.storage_key}
                      loading="lazy"
                    />
                  ) : (
                    <video src={asset.public_path} preload="metadata" muted />
                  )}
                </div>

                <div className="admin-media-card-title" title={asset.storage_key}>
                  {asset.storage_key}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Detail Modal */}
      {activeDetailAsset && (
        <div className="admin-modal-overlay" onClick={() => setActiveDetailAsset(null)}>
          <div className="admin-modal" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header">
              <h3>Media Asset Details</h3>
              <button
                type="button"
                className="admin-modal-close"
                onClick={() => setActiveDetailAsset(null)}
              >
                ×
              </button>
            </div>
            <div className="admin-modal-body">
              <div className="media-detail-grid">
                <div className="media-detail-preview">
                  {activeDetailAsset.media_type === "image" ? (
                    <img src={activeDetailAsset.public_path} alt="" />
                  ) : (
                    <video src={activeDetailAsset.public_path} controls />
                  )}
                </div>
                <div className="media-detail-info">
                  <div className="media-detail-field">
                    <span className="media-detail-label">Filename / Storage Key</span>
                    <span className="media-detail-value">{activeDetailAsset.storage_key}</span>
                  </div>
                  <div className="media-detail-field">
                    <span className="media-detail-label">File Type</span>
                    <span className="media-detail-value">{activeDetailAsset.mime_type}</span>
                  </div>
                  <div className="media-detail-field">
                    <span className="media-detail-label">File Size</span>
                    <span className="media-detail-value">{formatBytes(activeDetailAsset.size_bytes)}</span>
                  </div>
                  {activeDetailAsset.width && activeDetailAsset.height && (
                    <div className="media-detail-field">
                      <span className="media-detail-label">Dimensions</span>
                      <span className="media-detail-value">
                        {activeDetailAsset.width} × {activeDetailAsset.height} px
                      </span>
                    </div>
                  )}
                  <div className="media-detail-field">
                    <span className="media-detail-label">Uploaded At</span>
                    <span className="media-detail-value">
                      {new Date(activeDetailAsset.created_at).toLocaleString()}
                    </span>
                  </div>
                  <div className="media-detail-field">
                    <span className="media-detail-label">Public URL</span>
                    <div className="media-detail-value">
                      <code>{activeDetailAsset.public_path}</code>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <div className="admin-modal-footer">
               <button
                type="button"
                className={`admin-btn ${copiedId === activeDetailAsset.id ? "primary" : ""}`}
                onClick={() => copyUrl(activeDetailAsset.id, activeDetailAsset.public_path)}
              >
                {copiedId === activeDetailAsset.id ? (
                  <>
                    <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ marginRight: '6px' }}><polyline points="20 6 9 17 4 12"/></svg>
                    Copied!
                  </>
                ) : (
                  <>
                    <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ marginRight: '6px' }}><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
                    Copy URL
                  </>
                )}
              </button>
              <button
                type="button"
                className="admin-btn danger"
                onClick={() => handleDelete(activeDetailAsset.id)}
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ marginRight: '6px' }}><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/></svg>
                Delete permanently
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

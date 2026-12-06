"use client";

import { useEditor, EditorContent, NodeViewWrapper, ReactNodeViewRenderer } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import Link from "@tiptap/extension-link";
import CodeBlockLowlight from "@tiptap/extension-code-block-lowlight";
import Youtube from "@tiptap/extension-youtube";
import Placeholder from "@tiptap/extension-placeholder";
import Underline from "@tiptap/extension-underline";
import TextAlign from "@tiptap/extension-text-align";
import HorizontalRule from "@tiptap/extension-horizontal-rule";
import { common, createLowlight } from "lowlight";
import { useCallback, useEffect, useRef, useState } from "react";
import imageCompression from "browser-image-compression";
import { VideoBlock, ImageCompareBlock } from "@/lib/tiptap/extensions";
import { MediaManager } from "./MediaManager";

const lowlight = createLowlight(common);

function ResizableImageComponent({ node, updateAttributes, selected }: any) {
  const imgRef = useRef<HTMLImageElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [resizing, setResizing] = useState(false);
  const [width, setWidth] = useState(node.attrs.width || "100%");
  const widthRef = useRef(node.attrs.width || "100%");

  const align = node.attrs.align || "center";
  const caption = node.attrs.caption || "";

  useEffect(() => {
    setWidth(node.attrs.width || "100%");
    widthRef.current = node.attrs.width || "100%";
  }, [node.attrs.width]);

  const handleMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    setResizing(true);

    const startX = e.clientX;
    const startWidth = imgRef.current ? imgRef.current.clientWidth : 200;
    const parentWidth = containerRef.current?.parentElement ? containerRef.current.parentElement.clientWidth : 500;

    const handleMouseMove = (moveEvent: MouseEvent) => {
      const deltaX = moveEvent.clientX - startX;
      const newWidthPx = Math.max(50, startWidth + deltaX);
      const newWidthPercent = Math.min(100, Math.round((newWidthPx / parentWidth) * 100));
      const nextWidth = `${newWidthPercent}%`;
      setWidth(nextWidth);
      widthRef.current = nextWidth;
    };

    const handleMouseUp = () => {
      setResizing(false);
      document.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseup", handleMouseUp);
      updateAttributes({ width: widthRef.current });
    };

    document.addEventListener("mousemove", handleMouseMove);
    document.addEventListener("mouseup", handleMouseUp);
  };

  let alignmentStyle: React.CSSProperties = {
    display: "block",
    margin: "12px auto",
    textAlign: "center",
    clear: "both",
  };

  if (align === "left") {
    alignmentStyle = {
      float: "left",
      margin: "8px 16px 8px 0",
      clear: "none",
      display: "inline-block",
      maxWidth: "100%",
    };
  } else if (align === "right") {
    alignmentStyle = {
      float: "right",
      margin: "8px 0 8px 16px",
      clear: "none",
      display: "inline-block",
      maxWidth: "100%",
    };
  } else if (align === "full") {
    alignmentStyle = {
      display: "block",
      width: "100%",
      margin: "16px 0",
      clear: "both",
    };
  }

  const displayWidth = width.endsWith("%") ? `calc(${width} - 8px)` : width;

  return (
    <NodeViewWrapper
      ref={containerRef}
      className={`resizable-image-wrapper ${selected ? "is-selected" : ""}`}
      style={{
        ...alignmentStyle,
        width: align === "full" ? "100%" : displayWidth,
        position: "relative",
        userSelect: "none",
        verticalAlign: "top",
      }}
    >
      <div style={{ position: "relative", display: "inline-block", width: "100%" }}>
        <img
          ref={imgRef}
          src={node.attrs.src}
          alt={caption}
          style={{
            width: "100%",
            display: "block",
            borderRadius: "8px",
            outline: selected ? "2px solid #87bf4e" : "none",
            transition: resizing ? "none" : "outline 0.15s ease",
          }}
        />

        {/* Floating alignment actions */}
        {selected && (
          <div className="image-floating-toolbar">
            <button
              type="button"
              className={align === "left" ? "active" : ""}
              onClick={() => updateAttributes({ align: "left" })}
            >
              ◀ Left
            </button>
            <button
              type="button"
              className={align === "center" ? "active" : ""}
              onClick={() => updateAttributes({ align: "center" })}
            >
              ◼ Center
            </button>
            <button
              type="button"
              className={align === "right" ? "active" : ""}
              onClick={() => updateAttributes({ align: "right" })}
            >
              Right ▶
            </button>
            <button
              type="button"
              className={align === "full" ? "active" : ""}
              onClick={() => {
                updateAttributes({ align: "full", width: "100%" });
                setWidth("100%");
              }}
            >
              ↔ Full
            </button>
          </div>
        )}

        {selected && (
          <div
            onMouseDown={handleMouseDown}
            style={{
              position: "absolute",
              bottom: "8px",
              right: "8px",
              width: "14px",
              height: "14px",
              background: "#87bf4e",
              border: "2px solid white",
              cursor: "nwse-resize",
              borderRadius: "4px",
              boxShadow: "0 1px 3px rgba(0,0,0,0.4)",
              zIndex: 10,
            }}
          />
        )}
      </div>

      {(selected || caption) && (
        <div className="image-caption-container">
          <input
            className="image-caption-input"
            placeholder="Add caption (alt text)..."
            value={caption}
            onChange={(e) => updateAttributes({ caption: e.target.value })}
          />
        </div>
      )}
    </NodeViewWrapper>
  );
}

const CustomImage = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      width: {
        default: "100%",
        parseHTML: (element) => element.getAttribute("width") || element.style.width || "100%",
        renderHTML: (attributes) => {
          const w = attributes.width || "100%";
          const displayWidth = w.endsWith("%") ? `calc(${w} - 8px)` : w;
          return {
            width: attributes.width,
            style: `width: ${displayWidth}; max-width: 100%; height: auto; display: inline-block; vertical-align: top; margin: 4px;`,
          };
        },
      },
      align: {
        default: "center",
        parseHTML: (element) => element.getAttribute("align") || "center",
        renderHTML: (attributes) => ({
          align: attributes.align,
        }),
      },
      caption: {
        default: "",
        parseHTML: (element) => element.getAttribute("caption") || "",
        renderHTML: (attributes) => ({
          caption: attributes.caption,
        }),
      },
    };
  },
  addNodeView() {
    return ReactNodeViewRenderer(ResizableImageComponent);
  },
});

function CompareNodeComponent({ node, selected }: any) {
  const { before, after } = node.attrs;
  return (
    <NodeViewWrapper
      className={`editor-image-compare-wrapper ${selected ? "is-selected" : ""}`}
      style={{
        margin: "16px 0",
        border: selected ? "2px solid #87bf4e" : "1px solid var(--admin-border)",
        borderRadius: "8px",
        overflow: "hidden",
        background: "#000",
      }}
    >
      <div
        style={{
          padding: "8px 12px",
          background: "rgba(0,0,0,0.4)",
          borderBottom: "1px solid var(--admin-border)",
          fontSize: "12px",
          color: "var(--admin-text-muted)",
          display: "flex",
          justifyContent: "space-between",
        }}
      >
        <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
          <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>
          Image Comparison Block
        </span>
        {selected && <span style={{ color: "var(--admin-accent)" }}>Selected</span>}
      </div>
      <div style={{ display: "flex", gap: "1px", background: "var(--admin-border)" }}>
        <div style={{ flex: 1, position: "relative", aspectRatio: "16/10", overflow: "hidden" }}>
          {before ? (
            <img src={before} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
          ) : (
            <div style={{ height: "100%", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--admin-text-muted)" }}>No Before Image</div>
          )}
          <span style={{ position: "absolute", bottom: "8px", left: "8px", background: "rgba(0,0,0,0.6)", padding: "2px 6px", borderRadius: "4px", fontSize: "11px", color: "#fff" }}>Before</span>
        </div>
        <div style={{ flex: 1, position: "relative", aspectRatio: "16/10", overflow: "hidden" }}>
          {after ? (
            <img src={after} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
          ) : (
            <div style={{ height: "100%", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--admin-text-muted)" }}>No After Image</div>
          )}
          <span style={{ position: "absolute", bottom: "8px", left: "8px", background: "rgba(0,0,0,0.6)", padding: "2px 6px", borderRadius: "4px", fontSize: "11px", color: "#fff" }}>After</span>
        </div>
      </div>
    </NodeViewWrapper>
  );
}

const CustomImageCompare = ImageCompareBlock.extend({
  addNodeView() {
    return ReactNodeViewRenderer(CompareNodeComponent);
  },
});

type Props = {
  content: Record<string, unknown>;
  onChange: (json: Record<string, unknown>) => void;
};

async function uploadFile(file: File): Promise<string> {
  const isImage = file.type.startsWith("image/");
  let payload: Blob = file;
  if (isImage) {
    payload = await imageCompression(file, {
      maxSizeMB: 1.5,
      maxWidthOrHeight: 1920,
      useWebWorker: true,
      fileType: "image/webp",
    });
  }
  const form = new FormData();
  form.append("file", payload, "upload.bin");
  const res = await fetch("/api/media/upload", { method: "POST", body: form });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? "Upload failed");
  return data.url as string;
}

function pickFile(accept: string): Promise<File | null> {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = accept;
    input.onchange = () => resolve(input.files?.[0] ?? null);
    input.click();
  });
}

export function RichEditor({ content, onChange }: Props) {
  const hydrated = useRef(false);
  const [showMediaModal, setShowMediaModal] = useState(false);
  const [mediaModalType, setMediaModalType] = useState<"image" | "video">("image");

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        codeBlock: false,
        heading: { levels: [1, 2, 3] },
      }),
      Underline,
      Link.configure({ openOnClick: false, autolink: true }),
      CustomImage.configure({ inline: false, allowBase64: false }),
      VideoBlock,
      CustomImageCompare,
      CodeBlockLowlight.configure({ lowlight }),
      Youtube.configure({ width: 640, height: 360, nocookie: true }),
      Placeholder.configure({ placeholder: "Start writing your post…" }),
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      HorizontalRule,
    ],
    content,
    immediatelyRender: false,
    onUpdate: ({ editor: e }) => onChange(e.getJSON() as Record<string, unknown>),
    editorProps: {
      attributes: {
        class: "admin-editor-surface",
      },
      handleDrop(view, event) {
        const files = event.dataTransfer?.files;
        if (!files?.length) return false;
        event.preventDefault();
        const file = files[0];
        if (file.type.startsWith("image/")) {
          uploadFile(file)
            .then((url) => {
              const { schema } = view.state;
              const node = schema.nodes.image.create({ src: url });
              const pos = view.posAtCoords({
                left: event.clientX,
                top: event.clientY,
              })?.pos;
              if (pos != null) {
                view.dispatch(view.state.tr.insert(pos, node));
              }
            })
            .catch((err) => alert(err.message));
          return true;
        }
        return false;
      },
    },
  });

  useEffect(() => {
    if (!editor || hydrated.current) return;
    if (content && Object.keys(content).length > 0) {
      editor.commands.setContent(content, { emitUpdate: false });
    }
    hydrated.current = true;
  }, [editor, content]);

  const setHeading = useCallback(
    (level: 1 | 2 | 3) => {
      editor?.chain().focus().toggleHeading({ level }).run();
    },
    [editor],
  );

  const addImage = useCallback(() => {
    setMediaModalType("image");
    setShowMediaModal(true);
  }, []);

  const addCompare = useCallback(async () => {
    if (!editor) return;
    const beforeFile = await pickFile("image/*");
    if (!beforeFile) return;
    const afterFile = await pickFile("image/*");
    if (!afterFile) return;
    try {
      const [before, after] = await Promise.all([
        uploadFile(beforeFile),
        uploadFile(afterFile),
      ]);
      editor
        .chain()
        .focus()
        .insertContent({
          type: "imageCompare",
          attrs: { before, after },
        })
        .run();
    } catch (e) {
      alert(e instanceof Error ? e.message : "Upload failed");
    }
  }, [editor]);

  const addVideo = useCallback(() => {
    setMediaModalType("video");
    setShowMediaModal(true);
  }, []);

  const addYoutube = useCallback(() => {
    const url = prompt("Paste YouTube URL");
    if (url?.trim() && editor) {
      editor.commands.setYoutubeVideo({ src: url.trim() });
    }
  }, [editor]);

  const addLink = useCallback(() => {
    if (!editor) return;
    const prev = editor.getAttributes("link").href as string | undefined;
    const url = prompt("Link URL", prev ?? "https://");
    if (url === null) return;
    if (url === "") {
      editor.chain().focus().unsetLink().run();
      return;
    }
    editor.chain().focus().extendMarkRange("link").setLink({ href: url }).run();
  }, [editor]);

  if (!editor) {
    return <div className="admin-editor-loading">Loading editor…</div>;
  }

  const tool = (
    label: string,
    action: () => void,
    active?: boolean,
    title?: string,
  ) => (
    <button
      key={label}
      type="button"
      title={title ?? label}
      className={`admin-toolbar-btn${active ? " active" : ""}`}
      onMouseDown={(e) => {
        e.preventDefault();
        action();
      }}
    >
      {label}
    </button>
  );

  return (
    <div className="admin-editor-wrap">
      <div className="admin-toolbar">
        {tool("B", () => editor.chain().focus().toggleBold().run(), editor.isActive("bold"), "Bold")}
        {tool("I", () => editor.chain().focus().toggleItalic().run(), editor.isActive("italic"), "Italic")}
        {tool("U", () => editor.chain().focus().toggleUnderline().run(), editor.isActive("underline"), "Underline")}
        {tool("S", () => editor.chain().focus().toggleStrike().run(), editor.isActive("strike"), "Strikethrough")}
        <span className="admin-toolbar-sep" />
        {tool("H1", () => setHeading(1), editor.isActive("heading", { level: 1 }), "Heading 1")}
        {tool("H2", () => setHeading(2), editor.isActive("heading", { level: 2 }), "Heading 2")}
        {tool("H3", () => setHeading(3), editor.isActive("heading", { level: 3 }), "Heading 3")}
        {tool("¶", () => editor.chain().focus().setParagraph().run(), editor.isActive("paragraph"), "Paragraph")}
        <span className="admin-toolbar-sep" />
        {tool("•", () => editor.chain().focus().toggleBulletList().run(), editor.isActive("bulletList"), "Bullet list")}
        {tool("1.", () => editor.chain().focus().toggleOrderedList().run(), editor.isActive("orderedList"), "Numbered list")}
        {tool("❝", () => editor.chain().focus().toggleBlockquote().run(), editor.isActive("blockquote"), "Quote")}
        {tool("</>", () => editor.chain().focus().toggleCodeBlock().run(), editor.isActive("codeBlock"), "Code block")}
        {tool("—", () => editor.chain().focus().setHorizontalRule().run(), false, "Horizontal rule")}
        <span className="admin-toolbar-sep" />
        {tool("Link", addLink, editor.isActive("link"), "Insert link")}
        {tool("Image", addImage, false, "Insert image from library")}
        {tool("Compare", addCompare, false, "Before/after images")}
        {tool("Video", addVideo, false, "Insert video from library")}
        {tool("YT", addYoutube, editor.isActive("youtube"), "YouTube embed")}
        <span className="admin-toolbar-sep" />
        {tool("←", () => editor.chain().focus().setTextAlign("left").run(), editor.isActive({ textAlign: "left" }), "Align left")}
        {tool("↔", () => editor.chain().focus().setTextAlign("center").run(), editor.isActive({ textAlign: "center" }), "Center")}
        {tool("→", () => editor.chain().focus().setTextAlign("right").run(), editor.isActive({ textAlign: "right" }), "Align right")}
        {tool("Undo", () => editor.chain().focus().undo().run(), false, "Undo")}
        {tool("Redo", () => editor.chain().focus().redo().run(), false, "Redo")}
      </div>
      <EditorContent editor={editor} />

      {/* Media Selector Modal */}
      {showMediaModal && (
        <div className="admin-modal-overlay" onClick={() => setShowMediaModal(false)}>
          <div className="admin-modal" style={{ maxWidth: "800px" }} onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header">
              <h3>Select {mediaModalType === "image" ? "Images" : "Videos"}</h3>
              <button
                type="button"
                className="admin-modal-close"
                onClick={() => setShowMediaModal(false)}
              >
                ×
              </button>
            </div>
            <div className="admin-modal-body">
              <MediaManager
                defaultFilter={mediaModalType}
                multiple={true}
                onClose={() => setShowMediaModal(false)}
                onSelect={(selected) => {
                  if (selected.length === 0) return;
                  selected.forEach((asset) => {
                    if (asset.type === "image") {
                      editor.chain().focus().setImage({ src: asset.url }).run();
                    } else if (asset.type === "video") {
                      editor.chain().focus().insertContent({
                        type: "videoBlock",
                        attrs: { src: asset.url },
                      }).run();
                    }
                  });
                  setShowMediaModal(false);
                }}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

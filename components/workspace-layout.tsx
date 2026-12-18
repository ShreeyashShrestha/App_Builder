"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import {
  ArrowDownToLine, ArrowLeft, ArrowUpRight, Check, ChevronDown, ChevronRight,
  Code2, FileCode2, FileJson2, FileText, Folder, FolderOpen, Grip, ImagePlus,
  Layers2, Link2, MessageSquare, MoreHorizontal, PanelLeftClose, Plus, QrCode,
  RotateCcw, Send, Settings2, Smartphone, Sparkles, TabletSmartphone, WandSparkles,
} from "lucide-react";

type Project = { id: number; title: string; prompt: string; createdAt: string };
type Asset = { id: number; fileName: string; contentType: string; size: number };
type ChatMessage = { role: "user" | "assistant"; text: string };

const codeFiles = [
  { name: "app", kind: "folder", depth: 0 },
  { name: "(tabs)", kind: "folder", depth: 1 },
  { name: "index.tsx", kind: "tsx", depth: 2 },
  { name: "explore.tsx", kind: "tsx", depth: 2 },
  { name: "_layout.tsx", kind: "tsx", depth: 1 },
  { name: "components", kind: "folder", depth: 0 },
  { name: "ui", kind: "folder", depth: 1 },
  { name: "Button.tsx", kind: "tsx", depth: 2 },
  { name: "constants", kind: "folder", depth: 0 },
  { name: "theme.ts", kind: "tsx", depth: 1 },
  { name: "package.json", kind: "json", depth: 0 },
];

function BrandMark() {
  return <span className="brand-mark" aria-hidden="true"><span /><span /><span /><span /></span>;
}

function PhoneMockup({ compact = false }: { compact?: boolean }) {
  return <div className={`workspace-phone${compact ? " workspace-phone-compact" : ""}`}>
    <div className="phone-island" />
    <div className="phone-screen-content">
      <div className="phone-status"><span>9:41</span><span>●●● ▰</span></div>
      <div className="phone-app-top"><span className="phone-avatar">A</span><span>Good morning, Alex</span><MoreHorizontal size={17} /></div>
      <div className="phone-greeting">Make today<br /><em>count.</em></div>
      <div className="phone-progress"><div className="phone-progress-top"><b>Today&apos;s progress</b><span>3 of 5</span></div><div className="phone-progress-track"><i /></div></div>
      <div className="phone-section-label">YOUR ROUTINE <span>See all</span></div>
      <div className="phone-habit"><i className="habit-dot checked"><Check size={11} /></i><span><b>Morning stretch</b><small>10 minutes · 8:00 AM</small></span><span className="habit-time">✓</span></div>
      <div className="phone-habit"><i className="habit-dot checked"><Check size={11} /></i><span><b>Read a few pages</b><small>15 minutes · 9:00 AM</small></span><span className="habit-time">✓</span></div>
      <div className="phone-habit"><i className="habit-dot" /><span><b>Take a short walk</b><small>20 minutes · Anytime</small></span><span className="habit-time">···</span></div>
      <div className="phone-tabbar"><span>⌂<small>Today</small></span><span>◷<small>Activity</small></span><span>♡<small>Profile</small></span></div>
    </div>
  </div>;
}

function QrPlaceholder() {
  const cells = Array.from({ length: 81 }, (_, i) => {
    const x = i % 9;
    const y = Math.floor(i / 9);
    const finder = (x < 3 && y < 3) || (x > 5 && y < 3) || (x < 3 && y > 5);
    const edge = finder && (x % 6 === 0 || y % 6 === 0 || x % 6 === 2 || y % 6 === 2);
    const middle = finder && x % 6 === 1 && y % 6 === 1;
    const dark = finder ? edge || middle : (x * 7 + y * 11 + x * y) % 4 !== 0;
    return <i key={i} className={dark ? "qr-dark" : ""} />;
  });
  return <div className="qr-placeholder" aria-label="QR code placeholder">{cells}</div>;
}

export default function WorkspaceLayout({ project, assets }: { project: Project; assets: Asset[] }) {
  const [activeTab, setActiveTab] = useState<"preview" | "code">("preview");
  const [chatPrompt, setChatPrompt] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([
    { role: "user", text: project.prompt },
    { role: "assistant", text: "Your project is ready to shape. Describe a change or ask me to refine a screen." },
  ]);
  const [selectedScreen, setSelectedScreen] = useState("Today");
  const [draggedScreen, setDraggedScreen] = useState<string | null>(null);
  const [screenOrder, setScreenOrder] = useState(["Today", "Activity", "Profile"]);

  function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = chatPrompt.trim();
    if (!text) return;
    setMessages((current) => [...current, { role: "user", text }]);
    setChatPrompt("");
  }

  function moveScreen(target: string) {
    if (!draggedScreen || draggedScreen === target) return;
    setScreenOrder((current) => {
      const next = current.filter((item) => item !== draggedScreen);
      next.splice(next.indexOf(target), 0, draggedScreen);
      return next;
    });
    setDraggedScreen(null);
  }

  return <main className="workspace-shell">
    <header className="workspace-topbar">
      <div className="workspace-topbar-left">
        <Link href="/" className="workspace-logo" aria-label="AppBuilder home"><BrandMark /><span>AppBuilder</span></Link>
        <span className="topbar-divider" />
        <Link href="/" className="workspace-back-link"><ArrowLeft size={15} /><span>Projects</span></Link>
      </div>
      <div className="workspace-project-title"><span>{project.title || "Untitled project"}</span><ChevronDown size={14} /></div>
      <div className="workspace-topbar-actions">
        <span className="workspace-save-state"><i />Saved</span>
        <button className="workspace-header-button share-button" type="button"><Link2 size={14} />Share</button>
        <button className="workspace-header-button export-button" type="button"><ArrowDownToLine size={14} />Export</button>
        <button className="workspace-avatar" type="button" aria-label="Account menu">A</button>
      </div>
    </header>

    <div className="workspace-body">
      <aside className="chat-sidebar">
        <div className="panel-heading chat-heading"><div><span className="panel-heading-icon"><MessageSquare size={15} /></span><div><h1>AI chat</h1><p>Shape your app together</p></div></div><button className="icon-quiet" aria-label="Collapse chat" type="button"><PanelLeftClose size={16} /></button></div>
        <div className="chat-context"><span className="context-dot"><Sparkles size={12} /></span><span><b>Building from your idea</b><small>{project.title}</small></span><button type="button" aria-label="More project options"><MoreHorizontal size={16} /></button></div>
        <div className="chat-transcript" aria-live="polite">
          <div className="chat-date">TODAY</div>
          {messages.map((message, index) => message.role === "user" ? <div className="chat-user-message" key={index}>{message.text}</div> : <div className="chat-assistant-message" key={index}><div className="assistant-avatar"><WandSparkles size={14} /></div><div><div className="assistant-label">AppBuilder <span>· just now</span></div><p>{message.text}</p></div></div>)}
          <div className="chat-suggestion"><Sparkles size={13} /><span>Try asking: <b>“Add a weekly progress chart”</b></span></div>
        </div>
        <form className="chat-composer" onSubmit={sendMessage}>
          <textarea aria-label="Message the AI agent" placeholder="Ask for a change or add a detail..." value={chatPrompt} onChange={(event) => setChatPrompt(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); event.currentTarget.form?.requestSubmit(); } }} />
          <div className="composer-footer"><span>⌘ ↵ to send</span><div><button className="composer-tool" type="button" aria-label="Add image"><ImagePlus size={16} /></button><button className="composer-send" type="submit" aria-label="Send message" disabled={!chatPrompt.trim()}><Send size={14} /></button></div></div>
        </form>
        <div className="chat-model-row"><span><span className="model-status" />Claude 3.7 Sonnet</span><button type="button" aria-label="Chat settings"><Settings2 size={14} /></button></div>
      </aside>

      <section className="canvas-panel" aria-label="App canvas">
        <div className="canvas-toolbar"><div className="canvas-title"><Layers2 size={16} /><span>Canvas</span><span className="canvas-count">3 screens</span></div><div className="canvas-tools"><button type="button" className="canvas-tool-button"><Plus size={14} /><span>Add screen</span></button><span className="canvas-tool-separator" /><button type="button" className="canvas-tool-icon" aria-label="Undo"><RotateCcw size={15} /></button><button type="button" className="canvas-tool-icon" aria-label="Canvas options"><MoreHorizontal size={17} /></button></div></div>
        <div className="canvas-workspace">
          <div className="canvas-instruction"><Grip size={14} /> Drag screens to rearrange · Select a screen to edit</div>
          <div className="screen-cards" onDragOver={(event) => event.preventDefault()}>
            {screenOrder.map((screen, index) => <button type="button" key={screen} draggable onDragStart={() => setDraggedScreen(screen)} onDrop={() => moveScreen(screen)} onClick={() => setSelectedScreen(screen)} className={`screen-card${selectedScreen === screen ? " selected" : ""}`}>
              <div className="screen-card-top"><span className="screen-index">0{index + 1}</span><span className="screen-name">{screen}</span><MoreHorizontal size={15} /></div>
              <div className="screen-thumb"><PhoneMockup compact /></div>
              <div className="screen-card-bottom"><span><Grip size={12} />{screen}</span>{selectedScreen === screen && <span className="screen-selected-tag">Selected</span>}</div>
            </button>)}
            <button type="button" className="add-screen-card"><span><Plus size={19} /></span><b>Add a screen</b><small>Start with a blank screen</small></button>
          </div>
          <div className="canvas-footer"><span><TabletSmartphone size={14} /> Mobile app · iPhone 15</span><div><button type="button">−</button><span>100%</span><button type="button">+</button><i /><button type="button" aria-label="Canvas settings"><Settings2 size={14} /></button></div></div>
        </div>
      </section>

      <aside className="preview-panel">
        <div className="preview-tabs" role="tablist" aria-label="Workspace view">
          <button type="button" role="tab" aria-selected={activeTab === "preview"} className={activeTab === "preview" ? "active" : ""} onClick={() => setActiveTab("preview")}><Smartphone size={15} />App Preview</button>
          <button type="button" role="tab" aria-selected={activeTab === "code"} className={activeTab === "code" ? "active" : ""} onClick={() => setActiveTab("code")}><Code2 size={15} />Code</button>
          <button type="button" className="preview-panel-more" aria-label="Preview options"><MoreHorizontal size={17} /></button>
        </div>
        {activeTab === "preview" ? <div className="preview-content" role="tabpanel">
          <div className="preview-device-toolbar"><span><span className="device-live-dot" />Live preview</span><div><button type="button" aria-label="Choose device"><Smartphone size={14} /><ChevronDown size={12} /></button><button type="button" aria-label="Open preview in new window"><ArrowUpRight size={15} /></button></div></div>
          <div className="preview-stage"><PhoneMockup /></div>
          <div className="preview-screen-info"><span>{selectedScreen} screen</span><span>iPhone 15 · 393 × 852</span></div>
          <div className="expo-card"><div className="expo-heading"><span className="expo-icon"><QrCode size={16} /></span><div><b>Test on your device</b><small>Scan with Expo Go to try your app</small></div><ChevronRight size={16} /></div><div className="expo-qr-row"><QrPlaceholder /><div><span className="expo-status"><i />Waiting for preview</span><p>Once your app is generated, scan the QR code with your camera or Expo Go.</p><button type="button" disabled><Smartphone size={13} />Open Expo Go</button></div></div></div>
          {assets.length > 0 && <div className="workspace-assets-note"><FileText size={13} />{assets.length} reference {assets.length === 1 ? "file" : "files"} attached</div>}
        </div> : <div className="code-view" role="tabpanel">
          <div className="code-toolbar"><span><FolderOpen size={14} />Project files</span><button type="button" aria-label="Code options"><MoreHorizontal size={16} /></button></div>
          <div className="code-explorer">{codeFiles.map((file, index) => <button type="button" className={`code-file depth-${file.depth}${index === 2 ? " current" : ""}`} key={`${file.name}-${index}`}><span className="file-chevron">{file.kind === "folder" ? <ChevronRight size={13} /> : null}</span>{file.kind === "folder" ? <Folder size={14} /> : file.kind === "json" ? <FileJson2 size={14} /> : file.kind === "tsx" ? <FileCode2 size={14} /> : <FileText size={14} />}<span>{file.name}</span></button>)}</div>
          <div className="code-editor"><div className="editor-tab"><FileCode2 size={13} />index.tsx<span>×</span></div><div className="editor-empty"><Code2 size={22} /><b>Code will appear here</b><span>Generate your app to explore its source files.</span></div></div>
          <div className="code-bottom-bar"><span><i /> TypeScript</span><span>Expo · React Native</span></div>
        </div>}
      </aside>
    </div>
  </main>;
}

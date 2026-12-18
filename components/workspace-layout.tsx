"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  ArrowDownToLine, ArrowLeft, ArrowUpRight, Check, ChevronDown, ChevronRight,
  Code2, FileCode2, FileJson2, FileText, Folder, FolderOpen, Grip, ImagePlus,
  Layers2, Link2, MessageSquare, MoreHorizontal, PanelLeftClose, Plus, QrCode,
  RotateCcw, Send, Settings2, Smartphone, Sparkles, TabletSmartphone, WandSparkles,
} from "lucide-react";

type Project = { id: number; title: string; prompt: string; createdAt: string };
type Asset = { id: number; fileName: string; contentType: string; size: number };
type ChatMessage = { id: number; role: "user" | "assistant"; text: string; streaming?: boolean; status?: string };
type PlannedScreen = { name: string; purpose: string };
type AgentAction = "plan" | "revise" | "generate";
type RetryRequest = { action: AgentAction; details: Record<string, unknown> };
type WorkspaceSnapshot = {
  messages: ChatMessage[];
  plan: string;
  planPending: boolean;
  planApproved: boolean;
  generatedScreens: PlannedScreen[];
  screenOrder: string[];
  selectedScreen: string;
};

function extractScreens(plan: string): PlannedScreen[] {
  const lines = plan.split("\n");
  const heading = lines.findIndex((line) => /screens to build|planned screens|app screens/i.test(line));
  const candidates = (heading >= 0 ? lines.slice(heading + 1) : lines).map((line) => {
    const match = line.match(/^\s*\d+[.)]\s+\*\*(.+?)\*\*\s*(?:[\u2014\u2013:-]\s*(.*))?\s*$/);
    if (!match) return null;
    return { name: match[1].trim(), purpose: (match[2] || "A core screen in the app flow.").trim() };
  }).filter((screen): screen is PlannedScreen => Boolean(screen?.name));
  return candidates.slice(0, 10);
}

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

function PhoneMockup({ compact = false, screenName = "Your app" }: { compact?: boolean; screenName?: string }) {
  return <div className={`workspace-phone${compact ? " workspace-phone-compact" : ""}`}>
    <div className="phone-island" />
    <div className="phone-screen-content">
      <div className="phone-status"><span>9:41</span><span>●●● ▰</span></div>
      <div className="phone-app-top"><span className="phone-avatar">A</span><span>Good morning, Alex</span><MoreHorizontal size={17} /></div>
      <div className="phone-greeting">{screenName}</div>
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
  const [messages, setMessages] = useState<ChatMessage[]>([{ id: 1, role: "user", text: project.prompt }]);
  const [plan, setPlan] = useState("");
  const [planPending, setPlanPending] = useState(false);
  const [planApproved, setPlanApproved] = useState(false);
  const [generatedScreens, setGeneratedScreens] = useState<PlannedScreen[]>([]);
  const [selectedScreen, setSelectedScreen] = useState("");
  const [draggedScreen, setDraggedScreen] = useState<string | null>(null);
  const [screenOrder, setScreenOrder] = useState<string[]>([]);
  const [agentBusy, setAgentBusy] = useState(false);
  const [retryRequest, setRetryRequest] = useState<RetryRequest | null>(null);
  const [historyReady, setHistoryReady] = useState(false);
  const transcriptRef = useRef<HTMLDivElement>(null);
  const startedRef = useRef(false);
  const busyRef = useRef(false);
  const nextMessageId = useRef(2);

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;
    let saved: string | null = null;
    try {
      saved = window.localStorage.getItem(`appbuilder_workspace_${project.id}`);
    } catch {
      // Continue with a fresh planning run when browser storage is unavailable.
    }
    if (saved) {
      try {
        const snapshot = JSON.parse(saved) as WorkspaceSnapshot;
        if (Array.isArray(snapshot.messages) && typeof snapshot.plan === "string") {
          setMessages(snapshot.messages.map((message) => ({ ...message, streaming: false, status: undefined })));
          setPlan(snapshot.plan);
          setPlanPending(Boolean(snapshot.planPending));
          setPlanApproved(Boolean(snapshot.planApproved));
          setGeneratedScreens(Array.isArray(snapshot.generatedScreens) ? snapshot.generatedScreens : []);
          setScreenOrder(Array.isArray(snapshot.screenOrder) ? snapshot.screenOrder : []);
          setSelectedScreen(typeof snapshot.selectedScreen === "string" ? snapshot.selectedScreen : "");
          if (!snapshot.plan && snapshot.messages.some((message) => message.role === "assistant" && /could not finish|could not start|no API credits/i.test(message.text))) {
            setRetryRequest({ action: "plan", details: {} });
          }
          setHistoryReady(true);
          if (snapshot.planApproved && (snapshot.generatedScreens?.length ?? 0) < extractScreens(snapshot.plan).length) {
            void generateRemainingScreens(snapshot.plan, snapshot.generatedScreens ?? []);
          }
          return;
        }
      } catch {
        window.localStorage.removeItem(`appbuilder_workspace_${project.id}`);
      }
    }
    setHistoryReady(true);
    const assistantId = nextMessageId.current++;
    setMessages((current) => [...current, { id: assistantId, role: "assistant", text: "", streaming: true, status: "Starting the app plan..." }]);
    void streamAgent("plan", {}, assistantId).then((result) => {
      if (result) {
        setPlan(result);
        setPlanPending(extractScreens(result).length > 0);
      }
    });
  }, []);

  useEffect(() => {
    if (!historyReady) return;
    const snapshot: WorkspaceSnapshot = { messages, plan, planPending, planApproved, generatedScreens, screenOrder, selectedScreen };
    const timeout = window.setTimeout(() => {
      try {
        window.localStorage.setItem(`appbuilder_workspace_${project.id}`, JSON.stringify(snapshot));
      } catch {
        // The live workspace remains available if browser storage is full or disabled.
      }
    }, 250);
    return () => window.clearTimeout(timeout);
  }, [historyReady, messages, plan, planPending, planApproved, generatedScreens, screenOrder, selectedScreen, project.id]);

  useEffect(() => {
    transcriptRef.current?.scrollTo({ top: transcriptRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, agentBusy]);

  async function streamAgent(action: AgentAction, details: Record<string, unknown>, messageId: number) {
    busyRef.current = true;
    setAgentBusy(true);
    let assembled = "";
    let buffer = "";
    try {
      const response = await fetch(`/api/projects/${project.id}/agent`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action, ...details }),
      });
      if (!response.ok || !response.body) {
        const data = await response.json().catch(() => null) as { error?: string } | null;
        throw new Error(data?.error ?? "The AI agent could not start. Please try again.");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      const handleLine = (line: string) => {
        if (!line.trim()) return;
        const event = JSON.parse(line) as { type: string; text?: string };
        if (event.type === "status") {
          setMessages((current) => current.map((message) => message.id === messageId ? { ...message, status: event.text } : message));
        } else if (event.type === "delta" && event.text) {
          assembled += event.text;
          setMessages((current) => current.map((message) => message.id === messageId ? { ...message, text: assembled, status: undefined } : message));
        } else if (event.type === "complete" && event.text) {
          assembled = event.text;
        } else if (event.type === "error") {
          throw new Error(event.text ?? "The AI agent could not finish this step.");
        }
      };
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) handleLine(line);
      }
      buffer += decoder.decode();
      if (buffer.trim()) handleLine(buffer);
      setMessages((current) => current.map((message) => message.id === messageId ? { ...message, text: assembled, streaming: false, status: undefined } : message));
      setRetryRequest(null);
      return assembled;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "The AI agent could not finish this step.";
      setMessages((current) => current.map((message) => message.id === messageId ? { ...message, text: assembled || errorMessage, streaming: false, status: undefined } : message));
      setRetryRequest({ action, details });
      return null;
    } finally {
      busyRef.current = false;
      setAgentBusy(false);
    }
  }

  async function retryLastStep() {
    if (!retryRequest || busyRef.current) return;
    const request = retryRequest;
    const assistantId = nextMessageId.current++;
    setMessages((current) => [...current, { id: assistantId, role: "assistant", text: "", streaming: true, status: "Retrying the previous step..." }]);
    if (request.action === "generate") {
      setPlanApproved(true);
      setPlanPending(false);
      await generateRemainingScreens(plan, generatedScreens);
      return;
    }
    const result = await streamAgent(request.action, request.details, assistantId);
    if (result && (request.action === "plan" || request.action === "revise")) {
      setPlan(result);
      setPlanPending(extractScreens(result).length > 0);
    }
  }

  async function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = chatPrompt.trim();
    if (!text || busyRef.current || planApproved) return;
    const userId = nextMessageId.current++;
    const assistantId = nextMessageId.current++;
    setMessages((current) => [...current, { id: userId, role: "user", text }, { id: assistantId, role: "assistant", text: "", streaming: true, status: "Reviewing your feedback..." }]);
    setChatPrompt("");
    const updatedPlan = await streamAgent(plan ? "revise" : "plan", { message: text, ...(plan ? { plan } : {}) }, assistantId);
    if (updatedPlan) {
      setPlan(updatedPlan);
      setPlanPending(extractScreens(updatedPlan).length > 0);
    }
  }

  async function approvePlan() {
    if (!planPending || busyRef.current) return;
    const screens = extractScreens(plan);
    if (!screens.length) return;
    setPlanApproved(true);
    setPlanPending(false);
    await generateRemainingScreens(plan, []);
  }

  async function generateRemainingScreens(approvedPlan: string, existing: PlannedScreen[]) {
    setPlanApproved(true);
    const screens = extractScreens(approvedPlan);
    const finished = [...existing];
    for (let index = existing.length; index < screens.length; index += 1) {
      const screen = screens[index];
      const assistantId = nextMessageId.current++;
      setMessages((current) => [...current, { id: assistantId, role: "assistant", text: "", streaming: true, status: `Starting screen ${index + 1} of ${screens.length}: ${screen.name}...` }]);
      const brief = await streamAgent("generate", {
        plan: approvedPlan,
        screen: { ...screen, order: index + 1 },
        previousScreens: finished.map((item) => `${item.name}: ${item.purpose}`),
      }, assistantId);
      if (!brief) {
        setPlanApproved(false);
        return;
      }
      finished.push({ ...screen, purpose: brief });
      setGeneratedScreens([...finished]);
      setScreenOrder(finished.map((item) => item.name));
      if (index === 0) setSelectedScreen(screen.name);
    }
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
        <div className="chat-transcript" aria-live="polite" ref={transcriptRef}>
          <div className="chat-date">TODAY</div>
          {messages.map((message) => message.role === "user" ? <div className="chat-user-message" key={message.id}>{message.text}</div> : <div className="chat-assistant-message" key={message.id}><div className="assistant-avatar"><WandSparkles size={14} /></div><div><div className="assistant-label">AppBuilder <span> · {message.streaming ? "working" : "just now"}</span></div>{message.status && <div className="agent-status"><span className="agent-status-dot" />{message.status}</div>}{message.text && <p>{message.text}</p>}</div></div>)}
          {planPending && <div className="plan-approval-card"><div><b>Plan ready for your review</b><span>{extractScreens(plan).length} screens planned. Ask for changes, or approve to generate them one by one.</span></div><button type="button" onClick={approvePlan} disabled={agentBusy}><Check size={14} />Approve plan</button></div>}{planApproved && generatedScreens.length < extractScreens(plan).length && <div className="generation-progress"><span className="agent-status-dot" />Generating screen {generatedScreens.length + 1} of {extractScreens(plan).length}</div>}{!planPending && !planApproved && !agentBusy && plan && <div className="chat-suggestion"><Sparkles size={13} /><span>Tell me what to change in the plan, then review it again.</span></div>}
          {retryRequest && !agentBusy && <button type="button" className="agent-retry-button" onClick={retryLastStep}><RotateCcw size={12} />Retry last step</button>}
        </div>
        <form className="chat-composer" onSubmit={sendMessage}>
          <textarea aria-label="Message the AI agent" maxLength={8000} placeholder={planApproved ? generatedScreens.length >= extractScreens(plan).length ? "The approved screens are generated." : "Screen generation is in progress…" : "Ask for a change to the plan…"} value={chatPrompt} disabled={agentBusy || planApproved} onChange={(event) => setChatPrompt(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); event.currentTarget.form?.requestSubmit(); } }} />
          <div className="composer-footer"><span>Enter to send; Shift + Enter for a new line</span><div><button className="composer-tool" type="button" aria-label="Add image" disabled><ImagePlus size={16} /></button><button className="composer-send" type="submit" aria-label="Send message" disabled={!chatPrompt.trim() || agentBusy || planApproved}><Send size={14} /></button></div></div>
        </form>
        <div className="chat-model-row"><span><span className="model-status" />OpenAI Agents  |  {agentBusy ? "Working" : planApproved ? generatedScreens.length >= extractScreens(plan).length ? "Plan approved" : "Generating screens" : planPending ? "Awaiting approval" : "Ready"}</span><button type="button" aria-label="Chat settings"><Settings2 size={14} /></button></div>
      </aside>

      <section className="canvas-panel" aria-label="App canvas">
        <div className="canvas-toolbar"><div className="canvas-title"><Layers2 size={16} /><span>Canvas</span><span className="canvas-count">{generatedScreens.length} {generatedScreens.length === 1 ? "screen" : "screens"}</span></div><div className="canvas-tools"><button type="button" className="canvas-tool-button" disabled><Plus size={14} /><span>Add screen</span></button><span className="canvas-tool-separator" /><button type="button" className="canvas-tool-icon" aria-label="Undo" disabled><RotateCcw size={15} /></button><button type="button" className="canvas-tool-icon" aria-label="Canvas options"><MoreHorizontal size={17} /></button></div></div>
        <div className="canvas-workspace">
          <div className="canvas-instruction"><Grip size={14} />{generatedScreens.length ? "Drag screens to rearrange · Select a screen to edit" : planPending ? "Your planned screens appear here after approval" : "Your generated screens will appear here"}</div>
          <div className="screen-cards" onDragOver={(event) => event.preventDefault()}>
            {screenOrder.map((screen, index) => <button type="button" key={screen} draggable onDragStart={() => setDraggedScreen(screen)} onDrop={() => moveScreen(screen)} onClick={() => setSelectedScreen(screen)} className={`screen-card${selectedScreen === screen ? " selected" : ""}`}>
              <div className="screen-card-top"><span className="screen-index">0{index + 1}</span><span className="screen-name">{screen}</span><MoreHorizontal size={15} /></div>
              <div className="screen-thumb"><PhoneMockup compact screenName={screen} /></div>
              <div className="screen-card-bottom"><span><Grip size={12} />{screen}</span>{selectedScreen === screen && <span className="screen-selected-tag">Selected</span>}</div>
            </button>)}
            {generatedScreens.length === 0 && <div className="empty-canvas-card"><Sparkles size={18} /><b>Ready when you are</b><span>Review the plan in chat, then approve it to generate each screen.</span></div>}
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
          <div className="preview-stage"><PhoneMockup screenName={selectedScreen || "Your app"} /></div>
          <div className="preview-screen-info"><span>{selectedScreen || "No screen selected"}</span><span>iPhone 15 · 393 × 852</span></div>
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

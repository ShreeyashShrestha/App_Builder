"use client";

import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import {
  ArrowDown, ArrowRight, ArrowUp, AudioLines, Check, ChevronDown, CircleHelp,
  Compass, FileText, Image, LayoutGrid, Link2, Menu, Paperclip, Plus, Sparkles,
  Smartphone, X,
} from "lucide-react";
import { authClient } from "@/lib/auth-client";

const prompts = [
  { icon: LayoutGrid, title: "A simple habit tracker", detail: "Build a daily routine I can stick to" },
  { icon: Image, title: "A portfolio for my work", detail: "Showcase projects with a bold editorial feel" },
  { icon: Smartphone, title: "A local food guide", detail: "Find great spots around the neighborhood" },
  { icon: AudioLines, title: "A podcast companion", detail: "Save episodes and share the best moments" },
];

const publicApps = [
  { name: "Sunday Studio", category: "Creative portfolio", maker: "Maya Chen", tint: "lavender", mark: "ss", visual: "studio" },
  { name: "Good Habit", category: "Wellness", maker: "Alex Rivera", tint: "mint", mark: "gh", visual: "habit" },
  { name: "Local Table", category: "Food & drink", maker: "Jordan Lee", tint: "peach", mark: "lt", visual: "table" },
];

const myApps = [
  { name: "Pocket Planner", category: "Productivity", maker: "Your workspace", tint: "lavender", mark: "pp", visual: "studio" },
  { name: "Daily Rituals", category: "Wellness", maker: "Your workspace", tint: "mint", mark: "dr", visual: "habit" },
  { name: "Weekend Guide", category: "Travel", maker: "Your workspace", tint: "peach", mark: "wg", visual: "table" },
];

type Attachment = { file: File; url: string };

function AppPreview({ kind }: { kind: string }) {
  if (kind === "habit") return <div className="preview-habit"><div className="preview-line"><span>Today</span><span>4 of 5</span></div><div className="habit-grid">{Array.from({ length: 14 }, (_, i) => <i key={i} className={i < 9 ? "filled" : ""} />)}</div><div className="preview-task"><span className="task-check"><Check size={11} /></span><span>Take a morning walk</span></div><div className="preview-task muted-task"><span className="task-check" /><span>Read for 20 minutes</span></div></div>;
  if (kind === "table") return <div className="preview-table"><div className="table-top"><span>Discover nearby</span><span className="map-pill">Map view</span></div><div className="food-photo"><div className="food-bowl" /><div className="food-leaf" /><div className="food-card"><b>Little Fern</b><span>Brunch · 0.4 mi</span></div></div><div className="food-meta"><span>Open until 3 pm</span><span>★★★★★</span></div></div>;
  return <div className="preview-studio"><div className="studio-nav"><b>Studio</b><span>Work&nbsp;&nbsp;&nbsp; About</span></div><div className="studio-title">Making<br />space for<br /><em>good ideas.</em></div><div className="studio-art"><div className="art-shape" /><div className="art-sun" /><span>Selected work · 2025</span></div></div>;
}

function ProjectCard({ app, featured }: { app: (typeof publicApps)[number]; featured?: boolean }) {
  return <article className="project-card">
    <div className={`project-visual ${app.tint}`}><AppPreview kind={app.visual} /><span className="open-project"><ArrowUp size={15} /></span></div>
    <div className="project-info"><div className="project-name-row"><h3>{app.name}</h3>{featured && <span className="featured-label">Featured</span>}</div>
      <p>{app.category} <span>·</span> by {app.maker}</p></div>
  </article>;
}

export default function Home() {
  const { data: session } = authClient.useSession();
  const [prompt, setPrompt] = useState("");
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<"sign-in" | "sign-up">("sign-in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const isSignedIn = Boolean(session?.user);

  function attachFiles(event: ChangeEvent<HTMLInputElement>) {
    const selected = Array.from(event.target.files ?? []);
    setAttachments((current) => [...current, ...selected.slice(0, Math.max(0, 5 - current.length)).map((file) => ({ file, url: URL.createObjectURL(file) }))]);
    event.target.value = "";
  }

  function removeAttachment(index: number) {
    setAttachments((current) => {
      URL.revokeObjectURL(current[index].url);
      return current.filter((_, itemIndex) => itemIndex !== index);
    });
  }

  async function submitAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAuthBusy(true);
    setAuthError("");
    try {
      const result = authMode === "sign-in"
        ? await authClient.signIn.email({ email, password })
        : await authClient.signUp.email({ email, password, name: email.split("@")[0] });
      if (result.error) setAuthError(result.error.message ?? "Please check your details and try again");
      else setAuthOpen(false);
    } catch {
      setAuthError("We couldn't reach AppBuilder. Please try again.");
    } finally {
      setAuthBusy(false);
    }
  }

  function submitPrompt(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!prompt.trim()) return;
    setNotice(isSignedIn ? "Your idea is ready. App creation will be available soon." : "Sign in to save your idea. App creation will be available soon.");
    if (!isSignedIn) setAuthOpen(true);
  }

  return <main className="home-shell">
    <header className="site-header">
      <a className="brand" href="#top" aria-label="AppBuilder home"><span className="brand-mark"><span /><span /><span /><span /></span><span>AppBuilder</span></a>
      <nav className={`main-nav ${menuOpen ? "nav-open" : ""}`} aria-label="Main navigation">
        <a href="#explore" onClick={() => setMenuOpen(false)}>Explore</a><a href="#ideas" onClick={() => setMenuOpen(false)}>Ideas</a><a href="#how-it-works" onClick={() => setMenuOpen(false)}>How it works</a>
      </nav>
      <div className="header-actions"><a className="help-link" href="#how-it-works"><CircleHelp size={17} /><span>Help</span></a>
        {isSignedIn ? <button className="avatar-button" aria-label="Account menu">{session?.user?.name?.slice(0, 1).toUpperCase() ?? "A"}</button> : <button className="sign-in-button" onClick={() => { setAuthMode("sign-in"); setAuthOpen(true); }}>Sign in <ArrowRight size={15} /></button>}
        <button className="menu-button" aria-label="Toggle navigation" aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}>{menuOpen ? <X size={20} /> : <Menu size={20} />}</button>
      </div>
    </header>

    <section className="hero" id="top">
      <div className="hero-kicker"><span className="kicker-icon"><Sparkles size={14} /></span> Your next idea starts here</div>
      <h1>Make an app out of<br className="desktop-break" /> <span>anything.</span></h1>
      <p className="hero-copy">Describe what you have in mind. AppBuilder turns your idea into a real app, ready to make your own.</p>

      <form className="prompt-box" onSubmit={submitPrompt}>
        <label className="visually-hidden" htmlFor="app-prompt">Describe the app you want to create</label>
        <textarea id="app-prompt" value={prompt} onChange={(event) => setPrompt(event.target.value)} placeholder="A little app that helps me…" rows={3} />
        {attachments.length > 0 && <div className="attachment-list">{attachments.map(({ file, url }, index) => <div className="attachment-preview" key={`${file.name}-${index}`}>{file.type.startsWith("image/") ? <img src={url} alt="" /> : <span className="file-icon"><FileText size={17} /></span>}<span className="attachment-name">{file.name}</span><button type="button" aria-label={`Remove ${file.name}`} onClick={() => removeAttachment(index)}><X size={14} /></button></div>)}</div>}
        {notice && <p className="prompt-notice" role="status">{notice}</p>}
        <div className="prompt-toolbar"><div className="prompt-tools"><input ref={fileInput} type="file" multiple accept="image/*,.pdf,.txt,.doc,.docx" onChange={attachFiles} hidden /><button type="button" className="tool-button" onClick={() => fileInput.current?.click()}><Paperclip size={16} /><span>Attach</span></button><button type="button" className="tool-button model-button"><Sparkles size={15} /><span>AppBuilder AI</span><ChevronDown size={14} /></button></div>
          <div className="prompt-send-hint"><span>Press <kbd>↵</kbd> to create</span><button className="send-button" type="submit" aria-label="Create app" disabled={!prompt.trim()}><ArrowUp size={19} /></button></div>
        </div>
      </form>

      <div className="suggestions" id="ideas"><div className="suggestions-heading"><span>Need a starting point?</span><button type="button" onClick={() => setPrompt("")}>Clear</button></div><div className="suggestion-grid">{prompts.map(({ icon: Icon, title, detail }) => <button className="suggestion-chip" type="button" key={title} onClick={() => { setPrompt(`${title}: ${detail.toLowerCase()}.`); setNotice(""); }}><span className="suggestion-icon"><Icon size={17} /></span><span className="suggestion-text"><b>{title}</b><small>{detail}</small></span><Plus className="suggestion-plus" size={16} /></button>)}</div></div>
    </section>

    <section className="projects-section" id="explore">
      <div className="section-heading"><div><div className="section-eyebrow">{isSignedIn ? "Your workspace" : "Made with AppBuilder"}</div><h2>{isSignedIn ? "Pick up where you left off" : "A little inspiration"}</h2><p>{isSignedIn ? "Your apps, all in one place." : "Real ideas, made real by the community."}</p></div><a href="#explore" className="view-all">{isSignedIn ? "All projects" : "Explore all apps"}<ArrowRight size={16} /></a></div>
      <div className="project-grid">{(isSignedIn ? myApps : publicApps).map((app, index) => <ProjectCard key={app.name} app={app} featured={!isSignedIn && index === 0} />)}</div>
    </section>

    <section className="how-section" id="how-it-works"><div className="how-icon"><Compass size={20} /></div><div><h2>From first thought to first tap</h2><p>Tell us what you want to make, then shape it together with AI.</p></div><a href="#top" aria-label="Back to the prompt"><ArrowDown size={17} /></a></section>
    <footer className="site-footer"><a className="brand footer-brand" href="#top"><span className="brand-mark"><span /><span /><span /><span /></span><span>AppBuilder</span></a><span>Good ideas deserve to be apps.</span><a href="#top">Back to top ↑</a></footer>

    {authOpen && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setAuthOpen(false); }}><section className="auth-modal" role="dialog" aria-modal="true" aria-labelledby="auth-title"><button className="modal-close" onClick={() => setAuthOpen(false)} aria-label="Close"><X size={18} /></button><div className="modal-mark"><span className="brand-mark"><span /><span /><span /><span /></span></div><h2 id="auth-title">{authMode === "sign-in" ? "Welcome back" : "Make it yours"}</h2><p>{authMode === "sign-in" ? "Sign in to pick up where you left off." : "Create an account to save your app ideas."}</p><form className="auth-form" onSubmit={submitAuth}><label htmlFor="auth-email">Email</label><input id="auth-email" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" /><label htmlFor="auth-password">Password</label><input id="auth-password" type="password" autoComplete={authMode === "sign-in" ? "current-password" : "new-password"} minLength={8} required value={password} onChange={(event) => setPassword(event.target.value)} placeholder="At least 8 characters" />{authError && <p className="auth-error" role="alert">{authError}</p>}<button className="auth-submit" type="submit" disabled={authBusy}>{authBusy ? "One moment…" : authMode === "sign-in" ? "Sign in" : "Create account"}<ArrowRight size={16} /></button></form><p className="auth-switch">{authMode === "sign-in" ? "New to AppBuilder?" : "Already have an account?"}<button onClick={() => { setAuthMode(authMode === "sign-in" ? "sign-up" : "sign-in"); setAuthError(""); }}>{authMode === "sign-in" ? "Create an account" : "Sign in"}</button></p></section></div>}
  </main>;
}

"use client";

import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowDown, ArrowRight, ArrowUp, AudioLines, Check, ChevronDown, CircleHelp,
  Compass, FileText, Github, Image, LayoutGrid, LogOut, Menu, Paperclip, Plus, Sparkles,
  Smartphone, X,
} from "lucide-react";
import { clearPendingFiles, loadPendingFiles, savePendingFiles } from "@/lib/pending-assets";
import { MAX_ASSET_SIZE, MAX_ASSET_TOTAL_SIZE, MAX_PROJECT_ASSETS, resolveAssetContentType } from "@/lib/project-assets";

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

type Attachment = { file: File; url: string; contentType: string };
type SessionUser = { id: number; name: string | null; email: string; credits: number };
type SavedProject = { id: number; title: string; prompt: string; status: string; createdAt: string };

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
  const router = useRouter();
  const [session, setSession] = useState<SessionUser | null>(null);
  const [projects, setProjects] = useState<SavedProject[]>([]);
  const [prompt, setPrompt] = useState("");
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<"sign-in" | "sign-up">("sign-in");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [sessionReady, setSessionReady] = useState(false);
  const [notice, setNotice] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const pendingPrompt = useRef(false);
  const socialCallbackStarted = useRef(false);
  const submissionInProgress = useRef(false);
  const isSignedIn = Boolean(session);
  const projectCards = projects.map((project, index) => ({
    ...publicApps[index % publicApps.length],
    name: project.title,
    category: project.status === "draft" ? "Prompt saved" : project.status,
    maker: "Your workspace",
  }));

  async function loadProjects() {
    const response = await fetch("/api/projects", { cache: "no-store" });
    if (!response.ok) return;
    const data = await response.json() as { projects?: SavedProject[] };
    setProjects(data.projects ?? []);
  }

  useEffect(() => {
    let active = true;
    void fetch("/api/auth/session", { cache: "no-store" })
      .then(async (response) => response.ok ? await response.json() as { user?: SessionUser | null } : null)
      .then(async (data) => {
        if (!active || !data?.user) return;
        setSession(data.user);
        await loadProjects();
      })
      .catch(() => undefined)
      .finally(() => {
      if (active) setSessionReady(true);
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (socialCallbackStarted.current) return;
    const params = new URLSearchParams(window.location.hash.slice(1));
    const token = params.get("token");
    const providerError = params.get("error");
    const callbackState = new URL(window.location.href).searchParams.get("oauth_state");
    if (!token && !providerError) return;

    socialCallbackStarted.current = true;
    const cleanUrl = new URL(window.location.href);
    cleanUrl.searchParams.delete("oauth_state");
    window.history.replaceState(null, "", `${cleanUrl.pathname}${cleanUrl.search}`);
    const savedPrompt = sessionStorage.getItem("appbuilder_oauth_prompt") ?? "";
    const shouldResume = sessionStorage.getItem("appbuilder_oauth_resume") === "1";
    if (savedPrompt) setPrompt(savedPrompt);
    pendingPrompt.current = shouldResume;
    const restoreFiles = () => loadPendingFiles().then((files) => {
      if (files.length) setAttachments(files.map((file) => ({ file, url: URL.createObjectURL(file), contentType: resolveAssetContentType(file.name, file.type) ?? "" })));
    });

    if (!token || !callbackState) {
      if (shouldResume) void restoreFiles().catch(() => setAuthError("Your selected files couldn't be restored. Please choose them again."));
      setAuthMode("sign-in");
      setAuthError(providerError ? "Google or GitHub sign-in wasn't completed. You can try again." : "We couldn't verify the sign-in response. Please try again.");
      setAuthOpen(true);
      return;
    }

    void fetch("/api/auth/social/callback", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ token, state: callbackState }),
    }).then(async (response) => {
      const data = await response.json() as { user?: SessionUser; error?: string };
      if (!response.ok || !data.user) throw new Error(data.error ?? "We couldn't finish signing you in.");
      setSession(data.user);
      sessionStorage.removeItem("appbuilder_oauth_prompt");
      sessionStorage.removeItem("appbuilder_oauth_resume");
      if (shouldResume && savedPrompt) {
        const files = await loadPendingFiles();
        setAttachments(files.map((file) => ({ file, url: URL.createObjectURL(file), contentType: resolveAssetContentType(file.name, file.type) ?? "" })));
        pendingPrompt.current = false;
        if (await createProject(savedPrompt, files)) await clearPendingFiles();
      } else {
        pendingPrompt.current = false;
        await clearPendingFiles();
        await loadProjects();
      }
    }).catch((error: unknown) => {
      if (shouldResume) void restoreFiles().catch(() => setAuthError("Your selected files couldn't be restored. Please choose them again."));
      setAuthMode("sign-in");
      setAuthError(error instanceof Error ? error.message : "We couldn't finish signing you in. Please try again.");
      setAuthOpen(true);
    });
  }, []);

  function attachFiles(event: ChangeEvent<HTMLInputElement>) {
    const selected = Array.from(event.target.files ?? []);
    let totalSize = attachments.reduce((total, item) => total + item.file.size, 0);
    const accepted: Attachment[] = [];
    let rejected = "";
    for (const file of selected) {
      const contentType = resolveAssetContentType(file.name, file.type);
      if (!contentType) { rejected = `${file.name} isn't a supported file type.`; continue; }
      if (file.size < 1 || file.size > MAX_ASSET_SIZE) { rejected = `${file.name} must be 15 MB or smaller.`; continue; }
      if (attachments.length + accepted.length >= MAX_PROJECT_ASSETS) { rejected = `You can attach up to ${MAX_PROJECT_ASSETS} files.`; continue; }
      if (totalSize + file.size > MAX_ASSET_TOTAL_SIZE) { rejected = "The combined file size must be 40 MB or less."; continue; }
      totalSize += file.size;
      accepted.push({ file, url: URL.createObjectURL(file), contentType });
    }
    setAttachments((current) => [...current, ...accepted]);
    if (rejected) setNotice(rejected);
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
      const response = await fetch(`/api/auth/${authMode === "sign-in" ? "sign-in" : "sign-up"}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, password, ...(authMode === "sign-up" ? { name: fullName } : {}) }),
      });
      const data = await response.json() as { user?: SessionUser; error?: string };
      if (!response.ok || !data.user) {
        setAuthError(data.error ?? "Please check your details and try again.");
        return;
      }
      setSession(data.user);
      setAuthOpen(false);
      setPassword("");
      setFullName("");
      if (pendingPrompt.current) {
        pendingPrompt.current = false;
        await createProject(prompt, attachments.map(({ file }) => file));
      } else {
        await loadProjects();
      }
    } catch {
      setAuthError("We couldn't reach AppBuilder. Please try again.");
    } finally {
      setAuthBusy(false);
    }
  }

  async function cleanupUploads(keys: string[]) {
    if (!keys.length) return;
    await fetch("/api/storage/cleanup", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ keys }),
    }).catch(() => undefined);
  }

  async function createProject(value: string, files: File[]) {
    if (submissionInProgress.current) return false;
    submissionInProgress.current = true;
    const uploaded: { key: string; name: string; contentType: string; size: number }[] = [];
    let stage = "preparing the project";
    setIsSubmitting(true);
    setNotice("");
    try {
      for (let index = 0; index < files.length; index += 1) {
        const file = files[index];
        const contentType = resolveAssetContentType(file.name, file.type);
        stage = `preparing an upload for ${file.name}`;
        setNotice(`Preparing asset ${index + 1} of ${files.length}…`);
        const urlResponse = await fetch("/api/storage/upload-urls", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ files: [{ name: file.name, contentType, size: file.size }] }),
        });
        const urlData = await urlResponse.json() as { uploads?: { key: string; name: string; contentType: string; size: number; url: string }[]; error?: string };
        if (!urlResponse.ok || !urlData.uploads?.[0]) {
          if (urlResponse.status === 401) {
            pendingPrompt.current = true;
            setAuthMode("sign-in");
            setAuthOpen(true);
          }
          throw new Error(urlData.error ?? `Could not prepare an upload for ${file.name}.`);
        }

        const target = urlData.uploads[0];
        uploaded.push({ key: target.key, name: target.name, contentType: target.contentType, size: target.size });
        stage = `uploading ${file.name}`;
        setNotice(`Uploading asset ${index + 1} of ${files.length}…`);
        const uploadThroughApp = async () => {
          setNotice(`Securely uploading asset ${index + 1} of ${files.length}...`);
          const response = await fetch("/api/storage/upload", {
            method: "POST",
            headers: {
              "content-type": target.contentType,
              "x-file-name": encodeURIComponent(file.name),
              "x-file-size": String(file.size),
            },
            body: file,
          });
          const data = await response.json() as { asset?: { key: string; name: string; contentType: string; size: number }; error?: string };
          if (!response.ok || !data.asset) throw new Error(data.error ?? `Could not upload ${file.name}.`);
          uploaded[uploaded.length - 1] = data.asset;
        };
        if (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1") {
          await cleanupUploads([target.key]);
          await uploadThroughApp();
          continue;
        }
        let uploadResponse: Response | undefined;
        try {
          uploadResponse = await fetch(target.url, { method: "PUT", headers: { "content-type": target.contentType }, body: file });
        } catch {
          // The storage bucket may reject browser origins. Use the authenticated server upload route.
        }
        if (!uploadResponse?.ok) {
          await cleanupUploads([target.key]);
          await uploadThroughApp();
        }
      }

      stage = "saving the project";
      setNotice("Saving your project…");
      const response = await fetch("/api/projects", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ prompt: value, assets: uploaded }),
      });
      const data = await response.json() as { project?: SavedProject; error?: string };
      if (!response.ok || !data.project) {
        await cleanupUploads(uploaded.map((asset) => asset.key));
        if (response.status === 401) {
          pendingPrompt.current = true;
          setAuthMode("sign-in");
          setAuthOpen(true);
        }
        setNotice(data.error ?? "Your idea is still here. Please try again.");
        return false;
      }
      setProjects((current) => [data.project!, ...current]);
      setPrompt("");
      setAttachments((current) => {
        current.forEach(({ url }) => URL.revokeObjectURL(url));
        return [];
      });
      await clearPendingFiles().catch(() => undefined);
      router.push(`/workspace/${data.project.id}`);
      return true;
    } catch (error) {
      await cleanupUploads(uploaded.map((asset) => asset.key));
      const detail = error instanceof Error ? error.message : "Please try again.";
      setNotice(`We couldn't finish ${stage}. ${detail}`);
      return false;
    } finally {
      setIsSubmitting(false);
      submissionInProgress.current = false;
    }
  }

  function submitPrompt(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!sessionReady || isSubmitting) return;
    if (!prompt.trim() || prompt.trim().length > 8000) {
      if (prompt.trim().length > 8000) setNotice("Keep your idea under 8,000 characters.");
      return;
    }
    setNotice("");
    if (!isSignedIn) {
      pendingPrompt.current = true;
      setAuthMode("sign-in");
      setAuthOpen(true);
      return;
    }
    void createProject(prompt, attachments.map(({ file }) => file));
  }

  async function startSocialLogin(provider: "google" | "github") {
    try {
      if (pendingPrompt.current) await savePendingFiles(attachments.map(({ file }) => file));
      sessionStorage.setItem("appbuilder_oauth_prompt", prompt);
      sessionStorage.setItem("appbuilder_oauth_resume", pendingPrompt.current ? "1" : "0");
      window.location.assign(`/api/auth/social/${provider}`);
    } catch {
      setAuthError("Your browser couldn't start social sign-in. Please use email and password instead.");
    }
  }

  async function signOut() {
    await fetch("/api/auth/sign-out", { method: "POST" });
    setSession(null);
    setProjects([]);
    setNotice("You have been signed out.");
  }

  return <main className="home-shell">
    <header className="site-header">
      <a className="brand" href="#top" aria-label="AppBuilder home"><span className="brand-mark"><span /><span /><span /><span /></span><span>AppBuilder</span></a>
      <nav className={`main-nav ${menuOpen ? "nav-open" : ""}`} aria-label="Main navigation">
        <a href="#explore" onClick={() => setMenuOpen(false)}>Explore</a><a href="#ideas" onClick={() => setMenuOpen(false)}>Ideas</a><a href="#how-it-works" onClick={() => setMenuOpen(false)}>How it works</a>
      </nav>
      <div className="header-actions"><a className="help-link" href="#how-it-works"><CircleHelp size={17} /><span>Help</span></a>
        {isSignedIn ? <><span className="credit-balance">{session?.credits ?? 0} credits</span><button className="sign-out-button" onClick={signOut}><LogOut size={15} /><span>Sign out</span></button></> : <><button className="sign-up-button" onClick={() => { setAuthMode("sign-up"); setAuthError(""); setAuthOpen(true); }}>Sign up</button><button className="sign-in-button" onClick={() => { setAuthMode("sign-in"); setAuthError(""); setAuthOpen(true); }}>Sign in <ArrowRight size={15} /></button></>}
        <button className="menu-button" aria-label="Toggle navigation" aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}>{menuOpen ? <X size={20} /> : <Menu size={20} />}</button>
      </div>
    </header>

    <section className="hero" id="top">
      <div className="hero-kicker"><span className="kicker-icon"><Sparkles size={14} /></span> Your next idea starts here</div>
      <h1>Make an app out of<br className="desktop-break" /> <span>anything.</span></h1>
      <p className="hero-copy">Describe what you have in mind. AppBuilder turns your idea into a real app, ready to make your own.</p>

      <form className="prompt-box" onSubmit={submitPrompt}>
        <label className="visually-hidden" htmlFor="app-prompt">Describe the app you want to create</label>
        <textarea id="app-prompt" value={prompt} onChange={(event) => setPrompt(event.target.value)} placeholder="A little app that helps me…" rows={3} disabled={isSubmitting} />
        {attachments.length > 0 && <div className="attachment-list">{attachments.map(({ file, url }, index) => <div className="attachment-preview" key={`${file.name}-${index}`}>{file.type.startsWith("image/") ? <img src={url} alt="" /> : <span className="file-icon"><FileText size={17} /></span>}<span className="attachment-name">{file.name}</span><button type="button" aria-label={`Remove ${file.name}`} disabled={isSubmitting} onClick={() => removeAttachment(index)}><X size={14} /></button></div>)}</div>}
        {notice && <p className="prompt-notice" role="status">{notice}</p>}
        <div className="prompt-toolbar"><div className="prompt-tools"><input ref={fileInput} type="file" multiple accept="image/png,image/jpeg,image/webp,image/gif,image/avif,.pdf,.txt,.doc,.docx" onChange={attachFiles} hidden /><button type="button" className="tool-button" disabled={isSubmitting} onClick={() => fileInput.current?.click()}><Paperclip size={16} /><span>Attach</span></button><button type="button" className="tool-button model-button"><Sparkles size={15} /><span>AppBuilder AI</span><ChevronDown size={14} /></button></div>
          <div className="prompt-send-hint"><span>{isSubmitting ? notice : <>Press <kbd>↵</kbd> to create</>}</span><button className="send-button" type="submit" aria-label="Create app" disabled={!prompt.trim() || !sessionReady || isSubmitting}>{isSubmitting ? "…" : <ArrowUp size={19} />}</button></div>
        </div>
      </form>

      <div className="suggestions" id="ideas"><div className="suggestions-heading"><span>Need a starting point?</span><button type="button" onClick={() => setPrompt("")}>Clear</button></div><div className="suggestion-grid">{prompts.map(({ icon: Icon, title, detail }) => <button className="suggestion-chip" type="button" key={title} onClick={() => { setPrompt(`${title}: ${detail.toLowerCase()}.`); setNotice(""); }}><span className="suggestion-icon"><Icon size={17} /></span><span className="suggestion-text"><b>{title}</b><small>{detail}</small></span><Plus className="suggestion-plus" size={16} /></button>)}</div></div>
    </section>

    <section className="projects-section" id="explore">
      <div className="section-heading"><div><div className="section-eyebrow">{isSignedIn ? "Your workspace" : "Made with AppBuilder"}</div><h2>{isSignedIn ? "Pick up where you left off" : "A little inspiration"}</h2><p>{isSignedIn ? "Your apps, all in one place." : "Real ideas, made real by the community."}</p></div><a href="#explore" className="view-all">{isSignedIn ? "Your projects" : "Explore all apps"}<ArrowRight size={16} /></a></div>
      {isSignedIn ? projects.length ? <div className="project-grid">{projectCards.map((app, index) => <ProjectCard key={projects[index].id} app={app} />)}</div> : <div className="empty-projects"><span className="empty-project-icon"><Smartphone size={19} /></span><div><h3>Your first app starts with an idea</h3><p>Write a prompt above and we’ll save it to your workspace.</p></div><button type="button" onClick={() => document.getElementById("app-prompt")?.focus()}>Write a prompt <ArrowRight size={15} /></button></div> : <div className="project-grid">{publicApps.map((app, index) => <ProjectCard key={app.name} app={app} featured={index === 0} />)}</div>}
    </section>

    <section className="how-section" id="how-it-works"><div className="how-icon"><Compass size={20} /></div><div><h2>From first thought to first tap</h2><p>Tell us what you want to make, then shape it together with AI.</p></div><a href="#top" aria-label="Back to the prompt"><ArrowDown size={17} /></a></section>
    <footer className="site-footer"><a className="brand footer-brand" href="#top"><span className="brand-mark"><span /><span /><span /><span /></span><span>AppBuilder</span></a><span>Good ideas deserve to be apps.</span><a href="#top">Back to top ↑</a></footer>

    {authOpen && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !authBusy) setAuthOpen(false); }}><section className="auth-modal" role="dialog" aria-modal="true" aria-labelledby="auth-title"><button type="button" className="modal-close" onClick={() => setAuthOpen(false)} aria-label="Close" disabled={authBusy}><X size={18} /></button><div className="modal-mark"><span className="brand-mark"><span /><span /><span /><span /></span></div><h2 id="auth-title">{authMode === "sign-in" ? "Welcome back" : "Make it yours"}</h2><p>{authMode === "sign-in" ? "Sign in to pick up where you left off." : "Create an account to save your app ideas."}</p><div className="social-login"><button type="button" disabled={authBusy} onClick={() => startSocialLogin("google")}><span className="google-mark">G</span>Continue with Google</button><button type="button" disabled={authBusy} onClick={() => startSocialLogin("github")}><Github size={17} />Continue with GitHub</button></div><div className="auth-divider"><span>or continue with email</span></div><form className="auth-form" onSubmit={submitAuth}>{authMode === "sign-up" && <><label htmlFor="auth-name">Name</label><input id="auth-name" autoComplete="name" required minLength={1} maxLength={100} value={fullName} onChange={(event) => setFullName(event.target.value)} placeholder="Your name" /></>}<label htmlFor="auth-email">Email</label><input id="auth-email" type="email" autoComplete="email" required maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" /><label htmlFor="auth-password">Password</label><input id="auth-password" type="password" autoComplete={authMode === "sign-in" ? "current-password" : "new-password"} minLength={8} maxLength={128} required value={password} onChange={(event) => setPassword(event.target.value)} placeholder="At least 8 characters" />{authError && <p className="auth-error" role="alert">{authError}</p>}<button className="auth-submit" type="submit" disabled={authBusy}>{authBusy ? "One moment…" : authMode === "sign-in" ? "Sign in" : "Create account"}<ArrowRight size={16} /></button></form><p className="auth-switch">{authMode === "sign-in" ? "New to AppBuilder?" : "Already have an account?"}<button type="button" disabled={authBusy} onClick={() => { setAuthMode(authMode === "sign-in" ? "sign-up" : "sign-in"); setAuthError(""); }}>{authMode === "sign-in" ? "Create an account" : "Sign in"}</button></p></section></div>}
  </main>;
}

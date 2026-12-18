import { and, asc, eq } from "drizzle-orm";
import { ArrowLeft, Download, FileText, Image } from "lucide-react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { appProjects, db, projectAssets } from "@/db";
import { currentAppUser } from "@/lib/cloudhike-auth";

export default async function WorkspaceProjectPage({ params }: { params: Promise<{ projectId: string }> }) {
  const user = await currentAppUser();
  if (!user) redirect("/");

  const { projectId: projectValue } = await params;
  const projectId = Number(projectValue);
  if (!Number.isSafeInteger(projectId) || projectId < 1) notFound();

  const [project] = await db.select().from(appProjects)
    .where(and(eq(appProjects.id, projectId), eq(appProjects.userId, user.id)))
    .limit(1);
  if (!project) notFound();

  const assets = await db.select().from(projectAssets)
    .where(eq(projectAssets.projectId, project.id))
    .orderBy(asc(projectAssets.createdAt));

  return <main className="workspace-page">
    <header className="workspace-header"><Link href="/" className="workspace-back"><ArrowLeft size={16} />All projects</Link><div className="workspace-brand"><span className="brand-mark"><span /><span /><span /><span /></span>AppBuilder</div><span className="workspace-credits">{user.credits} credits</span></header>
    <article className="workspace-content">
      <div className="workspace-eyebrow">Project workspace</div>
      <div className="workspace-title-row"><div><h1>{project.title}</h1><p>Created {project.createdAt.toLocaleDateString(undefined, { dateStyle: "medium" })}</p></div><span className="project-status"><i />Draft</span></div>
      <section className="workspace-status-card"><div className="status-mark"><FileText size={19} /></div><div><h2>Project saved</h2><p>Your prompt and reference files are saved. App generation will be added in a later step.</p></div></section>
      <section className="workspace-section"><h2>Your prompt</h2><div className="workspace-prompt">{project.prompt}</div></section>
      <section className="workspace-section"><div className="workspace-section-heading"><div><h2>Reference assets</h2><p>{assets.length ? `${assets.length} ${assets.length === 1 ? "file" : "files"} attached` : "No files attached"}</p></div></div>
        {assets.length > 0 && <ul className="workspace-assets">{assets.map((asset) => <li key={asset.id}><span className="asset-kind">{asset.contentType.startsWith("image/") ? <Image size={17} /> : <FileText size={17} />}</span><span className="asset-details"><b>{asset.fileName}</b><small>{asset.contentType} · {(asset.size / 1024 / 1024).toFixed(asset.size >= 1024 * 1024 ? 1 : 2)} MB</small></span><a href={`/api/projects/${project.id}/assets/${asset.id}/download`} aria-label={`Download ${asset.fileName}`}><Download size={16} /></a></li>)}</ul>}
      </section>
    </article>
  </main>;
}

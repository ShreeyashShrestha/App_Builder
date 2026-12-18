import { and, asc, eq } from "drizzle-orm";
import { notFound, redirect } from "next/navigation";
import { appProjects, db, projectAssets } from "@/db";
import { currentAppUser } from "@/lib/cloudhike-auth";
import WorkspaceLayout from "@/components/workspace-layout";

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

  return <WorkspaceLayout project={{ id: project.id, title: project.title, prompt: project.prompt, createdAt: project.createdAt.toISOString() }} assets={assets.map((asset) => ({ id: asset.id, fileName: asset.fileName, contentType: asset.contentType, size: asset.size }))} />;
}

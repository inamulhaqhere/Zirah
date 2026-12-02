import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireAdminPage } from "@/lib/rbac/admin-pages";
import { PortalPage } from "@/components/ui";
import { TutorialEditor, type EditorBlock } from "@/components/portal/admin/tutorial-editor";
import { getTutorial, tutorialBlocks } from "@/lib/services/tutorials";

export const metadata: Metadata = { title: "Tutorial · Admin" };

/** One route for both /admin/blog/new and /admin/blog/<id>; the detail route guards with its list page. */
export default async function TutorialEditorPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdminPage("/admin/blog");
  const { id } = await params;

  if (id === "new") {
    return (
      <PortalPage
        title="New tutorial"
        description="Draft the guide, add code and images, then publish it to /tutorials."
        breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: "Tutorials", href: "/admin/blog" }, { label: "New" }]}
      >
        <TutorialEditor
          initial={{
            id: null,
            title: "",
            slug: "",
            excerpt: "",
            coverAssetId: null,
            division: null,
            tags: [],
            body: [] as EditorBlock[],
            status: "DRAFT",
          }}
        />
      </PortalPage>
    );
  }

  const tutorial = await getTutorial(id).catch(() => null);
  if (!tutorial) notFound();
  const status = tutorial.status === "PUBLISHED" ? "PUBLISHED" : "DRAFT";
  const division = tutorial.division === "NATIONAL" || tutorial.division === "INTERNATIONAL" ? tutorial.division : null;

  return (
    <PortalPage
      title={tutorial.title}
      description={status === "PUBLISHED" ? "Published — changes go live as soon as you save." : "Draft — nobody outside the console can see this yet."}
      breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: "Tutorials", href: "/admin/blog" }, { label: "Edit" }]}
    >
      <TutorialEditor
        initial={{
          id: tutorial.id,
          title: tutorial.title,
          slug: tutorial.slug,
          excerpt: tutorial.excerpt,
          coverAssetId: tutorial.coverAssetId,
          division,
          tags: tutorial.tags,
          body: tutorialBlocks(tutorial) as EditorBlock[],
          status,
        }}
      />
    </PortalPage>
  );
}

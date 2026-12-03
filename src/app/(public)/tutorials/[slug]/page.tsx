import { permanentRedirect } from "next/navigation";

export const instant = false;

export default async function TutorialRedirect({ params }: PageProps<"/tutorials/[slug]">) {
  const { slug } = await params;
  permanentRedirect(`/blog/${slug}`);
}

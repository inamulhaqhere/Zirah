import { permanentRedirect } from "next/navigation";

export const instant = false;

/** The tutorials section is now the blog; old links keep working. */
export default function TutorialsRedirect() {
  permanentRedirect("/blog");
}

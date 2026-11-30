import { ButtonLink, EmptyState } from "@/components/ui";
import { Container } from "@/components/public/section";

/** Shown for unknown public pages and for course slugs that are not published. */
export default function PublicNotFound() {
  return (
    <main id="main-content" className="flex-1 bg-white py-20 lg:py-28">
      <Container>
        <div className="mx-auto max-w-3xl">
          <h1 className="sr-only">Page not found</h1>
          <EmptyState
            as="h2"
            title="This page does not exist"
            description="The page may have moved, or the link may be wrong. Published courses are all listed in the catalogue."
            action={
              <>
                <ButtonLink href="/">Go to home page</ButtonLink>
                <ButtonLink href="/courses" variant="secondary">
                  Browse courses
                </ButtonLink>
              </>
            }
          />
        </div>
      </Container>
    </main>
  );
}

import type { Metadata } from "next";
import { PortalPage, Card, CardBody, CardHeader, Badge } from "@/components/ui";
import { JsonForm } from "@/components/portal/actions";
import { ProfilePhoto } from "@/components/portal/profile-photo";
import { apiGet } from "@/lib/client/server";

export const metadata: Metadata = { title: "Profile" };

type Me = {
  user: {
    id: string; email: string; firstName: string; lastName: string; phone: string | null;
    timezone: string | null; bio: string | null; country: string | null; roleKey: string; status: string;
  };
  divisionIds: string[];
};

export default async function MentorProfilePage() {
  const { user, divisionIds } = await apiGet<Me>("/api/auth/me");
  return (
    <PortalPage title="Your profile" description="How your name appears on classes, mentee records and certificates.">
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Details" description="Students see this name in their schedule and on notes you write." />
          <CardBody>
            <ProfilePhoto />
            <dl className="mb-6 grid gap-3 sm:grid-cols-2">
              <div><dt className="text-xs text-muted">Email</dt><dd className="text-sm font-medium text-ink">{user.email}</dd></div>
              <div><dt className="text-xs text-muted">Role</dt><dd className="text-sm font-medium text-ink"><Badge variant="neutral">{user.roleKey.replace(/_/g, " ")}</Badge></dd></div>
              <div><dt className="text-xs text-muted">Divisions</dt><dd className="text-sm font-medium text-ink">{divisionIds.length ? `${divisionIds.length} assigned` : "None"}</dd></div>
              <div><dt className="text-xs text-muted">Status</dt><dd className="text-sm font-medium text-ink">{user.status}</dd></div>
            </dl>
            <JsonForm
              path="/api/auth/profile"
              method="PATCH"
              submitLabel="Save profile"
              fields={[
                { name: "firstName", label: "First name", defaultValue: user.firstName },
                { name: "lastName", label: "Last name", defaultValue: user.lastName },
                { name: "phone", label: "Phone", defaultValue: user.phone ?? "" },
                { name: "timezone", label: "Time zone", defaultValue: user.timezone ?? "" },
                { name: "country", label: "Country", defaultValue: user.country ?? "" },
                { name: "bio", label: "About you", type: "textarea", defaultValue: user.bio ?? "" },
              ]}
            />
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Password" description="Use at least eight characters and avoid reusing another site's password." />
          <CardBody>
            <JsonForm
              path="/api/auth/password"
              submitLabel="Change password"
              fields={[
                { name: "currentPassword", label: "Current password", type: "password", required: true },
                { name: "newPassword", label: "New password", type: "password", required: true },
              ]}
            />
          </CardBody>
        </Card>
      </div>
    </PortalPage>
  );
}

import { requireSession } from "@/lib/rbac/guard";
import { avatarFor } from "@/lib/services/avatars";
import { AvatarUploader } from "@/components/portal/avatar-uploader";

/** Profile photo panel for the signed-in account; each portal profile page renders it. */
export async function ProfilePhoto() {
  const { user } = await requireSession();
  const photo = await avatarFor(user.id);
  return (
    <div className="mb-6 rounded-2xl border border-line bg-mist/50 p-4">
      <p className="mb-3 text-[11px] font-semibold tracking-[0.14em] text-muted uppercase">Profile photo</p>
      <AvatarUploader name={`${user.firstName} ${user.lastName}`} userId={user.id} hasPhoto={Boolean(photo)} />
    </div>
  );
}

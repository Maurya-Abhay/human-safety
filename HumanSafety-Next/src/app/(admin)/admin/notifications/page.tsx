import { AnnouncementManager } from "@/components/admin/AnnouncementManager";
import { ResourcePage } from "@/components/admin/ResourcePage";
import { currentPermissions } from "@/server/admin/page";

export default async function Page() {
  const granted = await currentPermissions();

  return (
    <div className="space-y-5">
      {granted.has("notifications.write") && <AnnouncementManager />}
      <ResourcePage
        heading="Notifications"
        tabs={[
          { resource: "notifications", title: "Queue" },
          { resource: "notification-templates", title: "Templates" },
        ]}
      />
    </div>
  );
}
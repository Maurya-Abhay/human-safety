import { ResourceDetailPage } from "@/components/admin/ResourceView";

export default async function UserDetailPage({
  params,
}: {
  params: Promise<{ userId: string }>;
}) {
  const { userId } = await params;

  return (
    <ResourceDetailPage
      resource="users"
      id={userId}
      title="User account"
      backHref="/admin/users"
    />
  );
}
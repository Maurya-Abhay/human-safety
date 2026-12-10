import { notFound } from "next/navigation";
import { ResourceDetailPage } from "@/components/admin/ResourceView";

const resourceTitles: Record<string, string> = {
  "organization-applications": "Application",
  organizations: "Organization",
  "organization-members": "Operator",
};

export default async function OrganizationDetailPage({
  params,
}: {
  params: Promise<{ resource: string; id: string }>;
}) {
  const { resource, id } = await params;
  const title = resourceTitles[resource];

  if (!title) {
    notFound();
  }

  return (
    <ResourceDetailPage
      resource={resource}
      id={id}
      title={title}
      backHref="/admin/organizations"
    />
  );
}
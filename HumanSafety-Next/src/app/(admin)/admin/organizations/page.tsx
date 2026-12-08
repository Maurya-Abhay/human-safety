import { ResourcePage } from "@/components/admin/ResourcePage";

export default function Page() {
  return (
    <ResourcePage
      heading="Organizations"
      tabs={[
        { resource: "organization-applications", title: "Applications" },
        { resource: "organizations", title: "Organizations" },
        { resource: "organization-members", title: "Operators" },
        { resource: "directory-reports", title: "Directory reports" },
      ]}
    />
  );
}
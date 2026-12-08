import { ResourcePage } from "@/components/admin/ResourcePage";

export default function Page() {
  return (
    <ResourcePage
      heading="Users"
      tabs={[
        { resource: "users", title: "Users" },
        { resource: "privacy-requests", title: "Privacy requests" },
      ]}
    />
  );
}
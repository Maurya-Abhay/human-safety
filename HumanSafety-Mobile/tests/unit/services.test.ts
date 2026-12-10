import { ApiClient, type RefreshStore } from "@/api/client";
import { EP } from "@/api/endpoint-map";
import { createServices } from "@/api/services";

const store: RefreshStore = {
  load: async () => null,
  save: async () => undefined,
  clear: async () => undefined,
};

test("profile photo upload allows time for the server and ImageKit to finish", async () => {
  const client = new ApiClient({ baseUrl: "https://api.test", store });
  const result = { avatarUrl: "/api/v1/profile/avatar", filename: "profile.jpg", contentType: "image/jpeg", size: 1024 };
  const call = jest.spyOn(client, "call").mockImplementation(async () => result as never);
  const form = new FormData();

  await createServices(client).profile.uploadAvatar(form);

  expect(call).toHaveBeenCalledWith(EP.profileAvatarUpload, { form, timeoutMs: 60_000 });
});

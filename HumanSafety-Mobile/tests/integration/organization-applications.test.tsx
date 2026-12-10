import React from "react";
import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import { ApiError } from "@/api/errors";
import { mockAuthState, renderScreen } from "./harness";

const mockApi = {
  profile: { get: jest.fn() },
  orgApplications: { list: jest.fn(), create: jest.fn(), link: jest.fn() },
};
const mockRouter = { push: jest.fn(), replace: jest.fn() };

jest.mock("@/providers/AuthProvider", () => ({ useAuth: () => require("./harness").mockAuthState }));
jest.mock("expo-router", () => ({
  router: {
    push: (...args: unknown[]) => mockRouter.push(...args),
    replace: (...args: unknown[]) => mockRouter.replace(...args),
  },
  useLocalSearchParams: () => ({ id: "legacy1" }),
}));
jest.mock("@/api/instance", () => ({
  api: {
    profile: { get: () => mockApi.profile.get() },
    orgApplications: {
      list: () => mockApi.orgApplications.list(),
      create: (body: unknown) => mockApi.orgApplications.create(body),
      link: (id: string) => mockApi.orgApplications.link(id),
    },
  },
  client: {},
  configError: null,
}));
import OrganizationApplications from "@/app/(user)/organization-applications";
import OrganizationApplicationDetail from "@/app/(user)/organization-applications/[id]";

const declaration = "I confirm I am authorized to apply and the information is accurate.";

async function fillValidApplication() {
  await fireEvent.changeText(screen.getByLabelText("Organization name"), "City Hospital");
  await fireEvent.changeText(screen.getByLabelText("Contact email"), "admin@example.com");
  await fireEvent.changeText(screen.getByLabelText("Organization address"), "123 Main Street");
  await fireEvent(screen.getByLabelText(declaration), "valueChange", true);
}

beforeEach(() => {
  jest.clearAllMocks();
  mockRouter.push.mockClear();
  mockRouter.replace.mockClear();
  mockApi.profile.get.mockResolvedValue({
    id: "u1",
    displayName: "Asha",
    phone: "+919876543210",
    email: null,
    emailVerified: false,
    vipActive: false,
    createdAt: null,
  });
  mockApi.orgApplications.list.mockResolvedValue({ items: [], activeCount: 0 });
  mockApi.orgApplications.create.mockResolvedValue({
    id: "a1",
    organizationName: "City Hospital",
    state: "pending",
    createdAt: "2026-12-03T00:00:00.000Z",
    updatedAt: "2026-12-03T00:00:00.000Z",
  });
  mockApi.orgApplications.link.mockResolvedValue({ organizationId: "org1", linked: true });
});

describe("organization applications", () => {
  test("keeps history visible when refresh fails and shows the submitted application", async () => {
    mockApi.orgApplications.list
      .mockResolvedValueOnce({
        items: [{
          id: "existing1",
          organizationName: "Existing Clinic",
          category: "hospital-clinic",
          contactName: "Asha",
          contactEmail: "asha@example.com",
          contactPhone: "+919876543210",
          address: "Old Road",
          services: [],
          state: "rejected",
          reviewReason: null,
          createdAt: "2026-12-02T00:00:00.000Z",
          updatedAt: "2026-12-02T00:00:00.000Z",
          organizationId: null,
          organizationLinked: false,
        }],
        activeCount: 0,
      })
      .mockRejectedValue(new Error("temporary list failure"));
    await renderScreen(<OrganizationApplications />);
    await screen.findByText("Existing Clinic");
    await fillValidApplication();
    await fireEvent.press(screen.getByRole("button", { name: "Submit application" }));

    await waitFor(() => expect(mockApi.orgApplications.create).toHaveBeenCalledWith({
      organizationName: "City Hospital",
      category: "hospital-clinic",
      contactEmail: "admin@example.com",
      address: "123 Main Street",
      services: [],
      declaration: true,
    }));
    await screen.findByText("Application submitted. Check your application history above for status updates.");
    await screen.findByText("City Hospital");
    expect(screen.getByText("Existing Clinic")).toBeTruthy();
    expect(screen.getByText("Something unexpected happened. Please try again.")).toBeTruthy();
  });

  test("does not block submission when the initial history request fails", async () => {
    mockApi.orgApplications.list.mockRejectedValueOnce(new Error("temporary list failure"));
    await renderScreen(<OrganizationApplications />);
    await screen.findByText("Something unexpected happened. Please try again.");
    await fillValidApplication();
    await fireEvent.press(screen.getByRole("button", { name: "Submit application" }));

    await waitFor(() => expect(mockApi.orgApplications.create).toHaveBeenCalled());
    await screen.findByText("Application submitted. Check your application history above for status updates.");
  });

  test("explains invalid contact email before sending the request", async () => {
    await renderScreen(<OrganizationApplications />);
    await fireEvent.changeText(screen.getByLabelText("Organization name"), "City Hospital");
    await fireEvent.changeText(screen.getByLabelText("Contact email"), "not-an-email");
    await fireEvent.changeText(screen.getByLabelText("Organization address"), "123 Main Street");
    await fireEvent(screen.getByLabelText(declaration), "valueChange", true);
    await fireEvent.press(screen.getByRole("button", { name: "Submit application" }));

    await screen.findByText("Enter a valid contact email address.");
    expect(mockApi.orgApplications.create).not.toHaveBeenCalled();
  });

  test("shows backend field errors and a support reference", async () => {
    mockApi.orgApplications.create.mockRejectedValueOnce(new ApiError({
      kind: "validation",
      status: 422,
      code: "VALIDATION_ERROR",
      message: "Invalid email",
      details: [{ path: "contactEmail", message: "Invalid email" }],
      requestId: "req_test123",
    }));
    await renderScreen(<OrganizationApplications />);
    await fillValidApplication();
    await fireEvent.press(screen.getByRole("button", { name: "Submit application" }));

    await screen.findByText(/contactEmail: Invalid email/);
    expect(screen.getByText(/Support reference: req_test123/)).toBeTruthy();
  });

  test("links an approved legacy application to the verified phone account and opens its workspace", async () => {
    mockApi.orgApplications.list.mockResolvedValueOnce({
      items: [{
        id: "legacy1",
        organizationName: "Legacy Hospital",
        category: "hospital-clinic",
        contactName: "Asha",
        contactEmail: "asha@example.com",
        contactPhone: "+919876543210",
        address: "Old Road",
        services: [],
        state: "approved",
        reviewReason: null,
        createdAt: "2026-12-02T00:00:00.000Z",
        updatedAt: "2026-12-02T00:00:00.000Z",
        organizationId: "org1",
        organizationLinked: false,
      }],
      activeCount: 0,
    });
    mockAuthState.reloadMemberships.mockResolvedValueOnce([{
      organizationId: "org1",
      name: "Legacy Hospital",
      orgType: "hospital",
      role: "admin",
      verified: true,
      availability: "available",
    }]);
    await renderScreen(<OrganizationApplications />);

    await screen.findByText("Your application is approved. Connect this older application to your verified phone account to open the organization workspace.");
    await fireEvent.press(screen.getByRole("button", { name: "Link and open organization" }));

    await waitFor(() => {
      expect(mockApi.orgApplications.link).toHaveBeenCalledWith("legacy1");
      expect(mockAuthState.setIntent).toHaveBeenCalledWith("organization");
      expect(mockAuthState.chooseWorkspace).toHaveBeenCalledWith({ kind: "org", orgId: "org1" });
      expect(mockRouter.replace).toHaveBeenCalledWith("/");
    });
  });

  test("opens an application's details and shows its current review step and submitted information", async () => {
    mockApi.orgApplications.list.mockResolvedValue({
      items: [{
        id: "legacy1",
        organizationName: "Legacy Hospital",
        category: "hospital-clinic",
        contactName: "Asha",
        contactEmail: "asha@example.com",
        contactPhone: "+919876543210",
        address: "Old Road",
        services: ["Emergency care"],
        state: "changes-requested",
        reviewReason: "Please update the contact email.",
        createdAt: "2026-12-02T00:00:00.000Z",
        updatedAt: "2026-12-03T00:00:00.000Z",
        organizationId: null,
        organizationLinked: false,
      }],
      activeCount: 1,
    });
    const listScreen = await renderScreen(<OrganizationApplications />);
    await screen.findByText("Legacy Hospital");
    await fireEvent.press(screen.getByRole("button", { name: "View application" }));
    expect(mockRouter.push).toHaveBeenCalledWith({
      pathname: "/(user)/organization-applications/[id]",
      params: { id: "legacy1" },
    });
    await listScreen.unmount();

    const detailScreen = await renderScreen(<OrganizationApplicationDetail />);
    await screen.findByText("Please update the contact email.");
    expect(screen.getByText("Legacy Hospital")).toBeTruthy();
    expect(screen.getByText("Old Road")).toBeTruthy();
    expect(screen.getByText("Emergency care")).toBeTruthy();
    expect(screen.getByText("+919876543210")).toBeTruthy();
    expect(screen.getByText("Changes requested")).toBeTruthy();
    await detailScreen.unmount();
  });

  test("switches the same account to its organization workspace after approval", async () => {
    mockApi.orgApplications.list.mockResolvedValueOnce({
      items: [{
        id: "approved1",
        organizationName: "City Hospital",
        category: "hospital-clinic",
        contactName: "Asha",
        contactEmail: "asha@example.com",
        contactPhone: "+919876543210",
        address: "Old Road",
        services: [],
        state: "approved",
        reviewReason: null,
        createdAt: "2026-12-02T00:00:00.000Z",
        updatedAt: "2026-12-03T00:00:00.000Z",
        organizationId: "org1",
        organizationLinked: true,
      }],
      activeCount: 0,
    });
    mockAuthState.reloadMemberships.mockResolvedValueOnce([{
      organizationId: "org1",
      name: "City Hospital",
      orgType: "hospital",
      role: "admin",
      verified: true,
      availability: "available",
    }]);
    await renderScreen(<OrganizationApplications />);
    await waitFor(() => expect(mockAuthState.reloadMemberships).toHaveBeenCalled());

    await waitFor(() => {
      expect(mockAuthState.setIntent).toHaveBeenCalledWith("organization");
      expect(mockAuthState.chooseWorkspace).toHaveBeenCalledWith({ kind: "org", orgId: "org1" });
      expect(mockRouter.replace).toHaveBeenCalledWith("/");
    });
  });
});

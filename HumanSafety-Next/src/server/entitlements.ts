import "server-only";

/**
 * One place that decides what a free account and a VIP account may do.
 *
 * Rule BIL-7: essential safety is never locked behind payment. SOS, alerts to trusted contacts, automatic
 * alerts to chosen organizations, crash/fall detection, check-ins and live location during an SOS are the
 * same for everyone. VIP raises capacity and adds convenience.
 */
export type Entitlements = {
  tier: "free" | "vip";
  maxTrustedContacts: number;
  maxActiveLocationShares: number;
  maxLocationShareHours: number;
  maxOwnedFamilies: number;
  maxFamilyPendingInvitations: number;
  aiMessagesPerDay: number;
  maxAutoShareOrganizations: number;
  maxOrganizationsPerSos: number;
  dataExportsPerDay: number;
  customSosMessage: boolean;
  prioritySupport: boolean;
};

export const FREE_ENTITLEMENTS: Entitlements = {
  tier: "free",
  maxTrustedContacts: 10,
  maxActiveLocationShares: 5,
  maxLocationShareHours: 24,
  maxOwnedFamilies: 5,
  maxFamilyPendingInvitations: 20,
  aiMessagesPerDay: 100,
  maxAutoShareOrganizations: 3,
  maxOrganizationsPerSos: 2,
  dataExportsPerDay: 3,
  customSosMessage: false,
  prioritySupport: false,
};

export const VIP_ENTITLEMENTS: Entitlements = {
  tier: "vip",
  maxTrustedContacts: 25,
  maxActiveLocationShares: 15,
  maxLocationShareHours: 72,
  maxOwnedFamilies: 15,
  maxFamilyPendingInvitations: 50,
  aiMessagesPerDay: 500,
  maxAutoShareOrganizations: 15,
  maxOrganizationsPerSos: 5,
  dataExportsPerDay: 10,
  customSosMessage: true,
  prioritySupport: true,
};

export function entitlementsFor(user: { vipActive?: boolean } | null | undefined): Entitlements {
  return user?.vipActive ? VIP_ENTITLEMENTS : FREE_ENTITLEMENTS;
}

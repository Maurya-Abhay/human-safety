import React from "react";
import { NotificationList } from "@/features/notifications/NotificationList";

export default function Inbox() {
  return <NotificationList base="/(user)" />;
}
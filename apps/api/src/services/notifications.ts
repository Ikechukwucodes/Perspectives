import mongoose from "mongoose";
import {
  Notification,
  NotificationEmailOutbox,
  NotificationPreference,
} from "../database/models/index.js";

export const notificationEvents = [
  "email_verified",
  "psychologist_application_submitted",
  "psychologist_approved",
  "psychologist_rejected",
  "more_information_requested",
  "appointment_booked",
  "appointment_confirmed",
  "appointment_cancelled",
  "appointment_reminder",
  "new_message",
  "message_request",
  "message_request_update",
  "report_update",
  "payment_update",
] as const;
export type NotificationEvent = (typeof notificationEvents)[number];

const copy: Record<
  NotificationEvent,
  { title: string; body: string; link: string }
> = {
  email_verified: {
    title: "Email verified",
    body: "Your email address has been verified.",
    link: "/patient/dashboard",
  },
  psychologist_application_submitted: {
    title: "Application received",
    body: "Your professional application was submitted for review.",
    link: "/psychologist/appointments",
  },
  psychologist_approved: {
    title: "Application update",
    body: "Your professional application has been approved.",
    link: "/psychologist/appointments",
  },
  psychologist_rejected: {
    title: "Application update",
    body: "There is an update to your professional application.",
    link: "/psychologist/appointments",
  },
  more_information_requested: {
    title: "Application update",
    body: "More information is needed for your professional application.",
    link: "/psychologist/appointments",
  },
  appointment_booked: {
    title: "Appointment requested",
    body: "An appointment request has been received.",
    link: "/patient/appointments",
  },
  appointment_confirmed: {
    title: "Appointment update",
    body: "An appointment has been confirmed.",
    link: "/patient/appointments",
  },
  appointment_cancelled: {
    title: "Appointment update",
    body: "An appointment has been cancelled.",
    link: "/patient/appointments",
  },
  appointment_reminder: {
    title: "Appointment reminder",
    body: "You have an upcoming appointment.",
    link: "/patient/appointments",
  },
  new_message: {
    title: "New private message",
    body: "You have a new private message.",
    link: "/patient/messages",
  },
  message_request: {
    title: "New contact request",
    body: "A patient has asked to start a private conversation.",
    link: "/psychologist/requests",
  },
  message_request_update: {
    title: "Contact request update",
    body: "There is an update to your contact request.",
    link: "/patient/messages",
  },
  report_update: {
    title: "Report update",
    body: "There is an update to a report you submitted.",
    link: "/patient/dashboard",
  },
  payment_update: {
    title: "Payment update",
    body: "There is an update to your payment.",
    link: "/patient/dashboard",
  },
};

type RealtimePublisher = (
  userId: string,
  payload: {
    id: string;
    type: NotificationEvent;
    title: string;
    body: string;
    link: string;
    createdAt: string;
  },
) => void;
let publishRealtime: RealtimePublisher | undefined;
export function setNotificationRealtimePublisher(
  publisher?: RealtimePublisher,
) {
  publishRealtime = publisher;
}

export async function createNotification(
  userId: string,
  type: NotificationEvent,
  role?: "patient" | "psychologist" | "admin",
) {
  if (!mongoose.isValidObjectId(userId) || !notificationEvents.includes(type))
    return;
  const userObjectId = new mongoose.Types.ObjectId(userId);
  const preference = await NotificationPreference.findOne({
    userId: userObjectId,
  }).lean();
  if (preference?.disabledEvents?.includes(type)) return;
  const item =
    role === "psychologist" && type === "new_message"
      ? { ...copy[type], link: "/psychologist/messages" }
      : role === "psychologist" && type === "appointment_cancelled"
        ? { ...copy[type], link: "/psychologist/appointments" }
        : copy[type];
  let created: Record<string, unknown> | null = null;
  if (preference?.inAppEnabled !== false) {
    created = await Notification.create({
      userId: userObjectId,
      type,
      ...item,
    });
  }
  if (preference?.emailEnabled) {
    await NotificationEmailOutbox.create({
      userId: userObjectId,
      eventType: type,
    });
  }
  if (created && preference?.realtimeEnabled !== false && publishRealtime) {
    publishRealtime(userId, {
      id: String(created._id),
      type,
      ...item,
      createdAt: new Date(
        String(created.createdAt ?? Date.now()),
      ).toISOString(),
    });
  }
}

export function safeNotification(row: Record<string, unknown>) {
  return {
    id: String(row._id),
    type: String(row.type),
    title: String(row.title),
    body: String(row.body),
    link: typeof row.link === "string" ? row.link : undefined,
    readAt: row.readAt instanceof Date ? row.readAt.toISOString() : null,
    createdAt:
      row.createdAt instanceof Date
        ? row.createdAt.toISOString()
        : new Date().toISOString(),
  };
}

export declare const notificationEvents: readonly ["email_verified", "psychologist_application_submitted", "psychologist_approved", "psychologist_rejected", "more_information_requested", "appointment_booked", "appointment_confirmed", "appointment_cancelled", "appointment_reminder", "new_message", "message_request", "message_request_update", "report_update", "payment_update"];
export type NotificationEvent = (typeof notificationEvents)[number];
type RealtimePublisher = (userId: string, payload: {
    id: string;
    type: NotificationEvent;
    title: string;
    body: string;
    link: string;
    createdAt: string;
}) => void;
export declare function setNotificationRealtimePublisher(publisher?: RealtimePublisher): void;
export declare function createNotification(userId: string, type: NotificationEvent, role?: "patient" | "psychologist" | "admin"): Promise<void>;
export declare function safeNotification(row: Record<string, unknown>): {
    id: string;
    type: string;
    title: string;
    body: string;
    link: string | undefined;
    readAt: string | null;
    createdAt: string;
};
export {};

import type { Server as HttpServer } from "node:http";
import { Server } from "socket.io";
import type { AuthStore, UserRole } from "../auth/store.js";
import { Router } from "express";
export type ConversationRecord = {
    id: string;
    patientId: string;
    psychologistId: string;
    lastMessage?: string;
    lastMessageAt?: Date;
    updatedAt?: Date;
};
export type MessageRecord = {
    id: string;
    conversationId: string;
    senderId: string;
    receiverId: string;
    content: string;
    messageType: "text";
    attachments: [];
    readAt?: Date;
    createdAt: Date;
};
export interface MessagingRepository {
    findConversation(id: string): Promise<ConversationRecord | undefined>;
    listConversations(userId: string): Promise<ConversationRecord[]>;
    listMessages(conversationId: string, before?: Date, limit?: number): Promise<MessageRecord[]>;
    searchConversations(userId: string, query: string): Promise<MessageRecord[]>;
    saveMessage(input: Omit<MessageRecord, "id" | "createdAt">): Promise<MessageRecord>;
    markRead(conversationId: string, receiverId: string, at: Date): Promise<Array<Pick<MessageRecord, "id">>>;
    createNotification(userId: string, role: UserRole): Promise<void>;
}
export declare class MongoMessagingRepository implements MessagingRepository {
    findConversation(id: string): Promise<ConversationRecord | undefined>;
    listConversations(userId: string): Promise<ConversationRecord[]>;
    listMessages(conversationId: string, before?: Date, limit?: number): Promise<MessageRecord[]>;
    searchConversations(userId: string, query: string): Promise<MessageRecord[]>;
    saveMessage(input: Omit<MessageRecord, "id" | "createdAt">): Promise<MessageRecord>;
    markRead(conversationId: string, receiverId: string, at: Date): Promise<Array<Pick<MessageRecord, "id">>>;
    createNotification(userId: string, role: UserRole): Promise<void>;
}
export declare function createMessagingGateway(httpServer: HttpServer, authStore: AuthStore, repository?: MessagingRepository, now?: () => number): {
    io: Server<import("socket.io").DefaultEventsMap, import("socket.io").DefaultEventsMap, import("socket.io").DefaultEventsMap, any>;
};
export declare function createMessagingRouter(authStore: AuthStore, repository?: MessagingRepository, now?: () => number): Router;

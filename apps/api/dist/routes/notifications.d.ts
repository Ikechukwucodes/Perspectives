import type { AuthStore } from "../auth/store.js";
export declare function createNotificationsRouter(store: AuthStore, now?: () => number): import("express-serve-static-core").Router;

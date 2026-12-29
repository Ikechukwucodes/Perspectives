import type { AuthStore } from "../auth/store.js";
export declare function createCrisisResourcesRouter(): import("express-serve-static-core").Router;
export declare function createReportRouter(store: AuthStore, now?: () => number): import("express-serve-static-core").Router;
export declare function createBlocksRouter(store: AuthStore, now?: () => number): import("express-serve-static-core").Router;
export declare function createAdminSafetyRouter(store: AuthStore, now?: () => number): import("express-serve-static-core").Router;

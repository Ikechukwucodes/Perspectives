import type { AuthStore } from "../auth/store.js";
export declare function createPaymentsRouter(store: AuthStore, now?: () => number): import("express-serve-static-core").Router;
export declare function createAdminPaymentsRouter(store: AuthStore, now?: () => number): import("express-serve-static-core").Router;

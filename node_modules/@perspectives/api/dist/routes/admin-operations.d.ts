import type { AuthStore } from "../auth/store.js";
export declare function createPlatformInfoRouter(): import("express-serve-static-core").Router;
export declare function createAdminOperationsRouter(store: AuthStore, now?: () => number): import("express-serve-static-core").Router;

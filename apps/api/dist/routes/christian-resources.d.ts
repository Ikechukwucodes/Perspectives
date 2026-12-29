import type { AuthStore } from "../auth/store.js";
export declare const resourceCategories: readonly ["hope", "encouragement", "grief", "anxiety-worry", "purpose", "relationships", "forgiveness", "prayer", "scripture-reflection", "faith"];
export declare function createChristianResourcesRouter(store: AuthStore, now?: () => number): import("express-serve-static-core").Router;

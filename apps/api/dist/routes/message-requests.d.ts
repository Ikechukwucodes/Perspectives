import { Router } from "express";
import type { AuthStore } from "../auth/store.js";
export declare function createMessageRequestsRouter(store: AuthStore, now?: () => number): Router;

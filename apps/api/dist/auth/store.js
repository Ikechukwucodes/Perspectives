import { createHash, randomUUID } from "node:crypto";
import mongoose from "mongoose";
import { User } from "../database/models/index.js";
export function hashSessionToken(token) {
    return createHash("sha256").update(token).digest("hex");
}
export class InMemoryAuthStore {
    users = new Map();
    sessions = new Map();
    revokedAccess = new Map();
    findUserByEmail(email) {
        return [...this.users.values()].find((user) => user.email === email);
    }
    findUserById(id) {
        return this.users.get(id);
    }
    hasRole(role) {
        return [...this.users.values()].some((user) => user.role === role);
    }
    createUser(input) {
        const user = {
            ...input,
            id: new mongoose.Types.ObjectId().toString(),
            createdAt: new Date().toISOString(),
        };
        this.users.set(user.id, user);
        return user;
    }
    async persistUser(user) {
        void user;
    }
    importUser(user) {
        this.users.set(user.id, user);
    }
    createSession(input) {
        const session = { ...input, id: randomUUID() };
        this.sessions.set(session.id, session);
        return session;
    }
    findSession(tokenHash) {
        return [...this.sessions.values()].find((session) => session.tokenHash === tokenHash);
    }
    revokeSession(id, at) {
        const session = this.sessions.get(id);
        if (session)
            session.revokedAt = at;
    }
    revokeAccess(jti, at) {
        this.revokedAccess.set(jti, at);
    }
    isAccessRevoked(jti) {
        return this.revokedAccess.has(jti);
    }
}
/** Loads durable user accounts from MongoDB while keeping auth lookups local and synchronous. */
export class MongoAuthStore extends InMemoryAuthStore {
    async initialize() {
        const rows = await User.find({}).select("+passwordHash").lean();
        for (const row of rows) {
            if (!row.passwordHash || !row.email)
                continue;
            const userId = String(row._id);
            const firstName = String(row.firstName ?? "").trim();
            const lastName = String(row.lastName ?? "").trim();
            const user = {
                id: userId,
                email: String(row.email).toLowerCase(),
                role: row.role,
                name: [firstName, lastName].filter(Boolean).join(" ") || "Account holder",
                emailVerified: Boolean(row.emailVerified),
                createdAt: row.createdAt instanceof Date
                    ? row.createdAt.toISOString()
                    : new Date().toISOString(),
                passwordHash: String(row.passwordHash),
                profile: {},
            };
            this.importUser(user);
        }
    }
    async persistUser(user) {
        const [firstName, ...lastNameParts] = user.name.trim().split(/\s+/);
        await User.findOneAndUpdate({ _id: new mongoose.Types.ObjectId(user.id) }, {
            $set: {
                firstName: firstName || "Account",
                lastName: lastNameParts.join(" ") || "Holder",
                email: user.email.toLowerCase(),
                passwordHash: user.passwordHash,
                role: user.role,
                emailVerified: user.emailVerified,
                accountStatus: "active",
            },
        }, {
            upsert: true,
            new: true,
            setDefaultsOnInsert: true,
            runValidators: true,
        });
    }
}
export function toSafeUser(user) {
    return Object.fromEntries(Object.entries(user).filter(([key]) => key !== "passwordHash"));
}

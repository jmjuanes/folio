import { jest, expect, describe, it, beforeEach } from "@jest/globals";

// in-memory replacement of idb-keyval
const db = new Map<string, any>();
jest.unstable_mockModule("idb-keyval", () => ({
    createStore: () => ({}),
    keys: async () => Array.from(db.keys()),
    get: async (key: string) => db.get(key),
    getMany: async (keys: string[]) => keys.map(key => db.get(key)),
    set: async (key: string, value: any) => {
        db.set(key, value);
    },
    setMany: async (entries: [string, any][]) => {
        entries.forEach(([key, value]) => db.set(key, value));
    },
    del: async (key: string) => {
        db.delete(key);
    },
    delMany: async (keys: string[]) => {
        keys.forEach(key => db.delete(key));
    },
    promisifyRequest: async () => {},
}));

// fake store of idb-keyval, that runs the transactions over the in-memory database
// note: if the transaction fails, the changes are not saved (like in indexeddb)
const store = async (mode: string, callback: (objectStore: any) => any) => {
    const changes = new Map<string, any>(db);
    await callback({
        put: (value: any, key: string) => changes.set(key, value),
        delete: (key: string) => changes.delete(key),
        transaction: {},
    });
    db.clear();
    changes.forEach((value, key) => db.set(key, value));
};

const { default: profile, BACKUP_KEY } = await import("../lite.ts");

describe("lite profile", () => {
    const initialize = () => {
        return profile.client.options?.initialize(store);
    };

    beforeEach(() => {
        db.clear();
    });

    // get the id of the migrated board
    const getBoardId = () => {
        return Array.from(db.keys()).find(key => key.startsWith("metadata:"))?.replace("metadata:", "") as string;
    };

    it("should migrate the board saved by the previous version of folio lite", async () => {
        db.set("folio:version", "1");
        db.set("folio:data", { version: "15", title: "My board", createdAt: 1, updatedAt: 2, elements: [] });
        db.set("folio:preferences", { grid: true });
        db.set("folio:library", { items: [] });
        await initialize();
        const boardId = getBoardId();
        // the board is saved with a random id (uuid)
        expect(boardId).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
        expect(Object.fromEntries(db)).toEqual({
            [boardId]: { version: "15", title: "My board", createdAt: 1, updatedAt: 2, elements: [] },
            [`metadata:${boardId}`]: { type: "board", name: "My board", created_at: 1, updated_at: 2 },
            // untouched copy of the original board
            [BACKUP_KEY]: { version: "15", title: "My board", createdAt: 1, updatedAt: 2, elements: [] },
            "preferences": { grid: true },
            "library": { items: [] },
        });
    });

    it("should keep the data of the previous version if the migration fails", async () => {
        db.set("folio:version", "1");
        db.set("folio:data", { version: "15", title: "My board" });
        const failingStore = async (mode: string, callback: (objectStore: any) => any) => {
            throw new Error("Transaction failed");
        };
        await expect(profile.client.options?.initialize(failingStore)).rejects.toThrow("Transaction failed");
        expect(Object.fromEntries(db)).toEqual({
            "folio:version": "1",
            "folio:data": { version: "15", title: "My board" },
        });
    });

    it("should set version 10 when the previous data has no version", async () => {
        db.set("folio:version", "1");
        db.set("folio:data", { title: "My board" });
        await initialize();
        expect(db.get(getBoardId()).version).toBe("10");
        // the backup is the original data, without the assumed version
        expect(db.get(BACKUP_KEY)).toEqual({ title: "My board" });
    });

    it("should not change anything if there is no data of the previous version", async () => {
        db.set("board", { title: "My board" });
        db.set("metadata:board", { name: "My board" });
        await initialize();
        expect(Object.fromEntries(db)).toEqual({
            "board": { title: "My board" },
            "metadata:board": { name: "My board" },
        });
    });
});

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
}));

const { default: profile } = await import("../lite.ts");

describe("lite profile", () => {
    const initialize = () => {
        return profile.client.options?.initialize({});
    };

    beforeEach(() => {
        db.clear();
    });

    it("should migrate the board saved by the previous version of folio lite", async () => {
        db.set("folio:version", "1");
        db.set("folio:data", { version: "15", title: "My board", createdAt: 1, updatedAt: 2, elements: [] });
        db.set("folio:preferences", { grid: true });
        db.set("folio:library", { items: [] });
        await initialize();
        expect(Object.fromEntries(db)).toEqual({
            "board": { version: "15", title: "My board", createdAt: 1, updatedAt: 2, elements: [] },
            "metadata:board": { type: "board", name: "My board", created_at: 1, updated_at: 2 },
            "preferences": { grid: true },
            "library": { items: [] },
        });
    });

    it("should set version 10 when the previous data has no version", async () => {
        db.set("folio:version", "1");
        db.set("folio:data", { title: "My board" });
        await initialize();
        expect(db.get("board").version).toBe("10");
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

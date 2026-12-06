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
    update: async (key: string, updater: (value: any) => any) => {
        db.set(key, updater(db.get(key)));
    },
    del: async (key: string) => {
        db.delete(key);
    },
    delMany: async (keys: string[]) => {
        keys.forEach(key => db.delete(key));
    },
}));

const { createLocalClient } = await import("../local.ts");

describe("createLocalClient", () => {
    const createClient = async () => {
        const client = createLocalClient({ dbName: "test", storeName: "test" });
        await client.connect();
        return client;
    };

    beforeEach(() => {
        db.clear();
    });

    it("should save the value and the metadata of a document in different keys", async () => {
        const client = await createClient();
        await client.create("doc1", { value: { title: "Doc 1" }, metadata: { name: "Doc 1" } });
        expect(db.get("doc1")).toEqual({ title: "Doc 1" });
        expect(db.get("metadata:doc1")).toEqual({ name: "Doc 1" });
    });

    it("should list only documents with metadata", async () => {
        const client = await createClient();
        await client.create("doc1", { value: {}, metadata: { name: "Doc 1" } });
        db.set("another-key", {});
        expect(await client.list()).toEqual([
            { id: "doc1", metadata: { name: "Doc 1" } },
        ]);
    });

    it("should get the value and the metadata of a document", async () => {
        const client = await createClient();
        await client.create("doc1", { value: { title: "Doc 1" }, metadata: { name: "Doc 1" } });
        expect(await client.get("doc1")).toEqual({
            id: "doc1",
            value: { title: "Doc 1" },
            metadata: { name: "Doc 1" },
        });
    });

    it("should merge the value and the metadata when updating a document", async () => {
        const client = await createClient();
        await client.create("doc1", { value: { title: "Doc 1", elements: [] }, metadata: { name: "Doc 1", type: "board" } });
        await client.update("doc1", { value: { title: "Doc 2" }, metadata: { name: "Doc 2" } });
        expect(db.get("doc1")).toEqual({ title: "Doc 2", elements: [] });
        expect(db.get("metadata:doc1")).toEqual({ name: "Doc 2", type: "board" });
    });

    it("should update only the metadata if no value is provided", async () => {
        const client = await createClient();
        await client.create("doc1", { value: { title: "Doc 1", elements: [] }, metadata: { name: "Doc 1", type: "board" } });
        await client.update("doc1", { metadata: { name: "Renamed" } });
        expect(db.get("doc1")).toEqual({ title: "Doc 1", elements: [] });
        expect(db.get("metadata:doc1")).toEqual({ name: "Renamed", type: "board" });
    });

    it("should remove the value and the metadata when deleting a document", async () => {
        const client = await createClient();
        await client.create("doc1", { value: {}, metadata: {} });
        await client.delete("doc1");
        expect(db.size).toBe(0);
    });
});

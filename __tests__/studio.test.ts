/**
 * @jest-environment node
 */
import { describe, it, expect, beforeAll, afterAll } from "@jest/globals";
import { createServer } from "node:http";
import { mkdtempSync, writeFileSync, rmSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { getConfig, checkConfig, readConfigFile, createHandler, createStorage } from "../studio.ts";
import type { Server } from "node:http";

describe("configuration", () => {
    let folder = "";

    beforeAll(() => {
        folder = mkdtempSync(join(tmpdir(), "folio-studio-"));
    });

    afterAll(() => {
        rmSync(folder, { recursive: true, force: true });
    });

    // @description write a configuration file in the temporal folder
    const writeConfig = (name: string, content: string): string => {
        const path = join(folder, name);
        writeFileSync(path, content, "utf8");
        return path;
    };

    it("should return the default configuration", () => {
        expect(getConfig([], {})).toEqual({ port: 8080, host: "", token: "", database: "data/folio.db" });
    });

    it("should read the configuration file", () => {
        const path = writeConfig("config.json", JSON.stringify({ $schema: "./schema.json", port: 3000, token: "abc" }));
        expect(getConfig(["--config", path], {})).toMatchObject({ port: 3000, token: "abc", database: "data/folio.db" });
        expect(getConfig([], { FOLIO_CONFIG: path })).toMatchObject({ port: 3000, token: "abc" });
    });

    it("should give precedence to the arguments over the env variables, and to the env variables over the file", () => {
        const path = writeConfig("precedence.json", JSON.stringify({ port: 3000, host: "127.0.0.1", token: "file", database: "file.db" }));
        const env = { FOLIO_PORT: "4000", FOLIO_TOKEN: "env" };
        expect(getConfig(["-c", path], env)).toEqual({ port: 4000, host: "127.0.0.1", token: "env", database: "file.db" });
        expect(getConfig(["-c", path, "--port", "5000", "--token", "args"], env)).toEqual({ port: 5000, host: "127.0.0.1", token: "args", database: "file.db" });
    });

    it("should fail with unknown fields or invalid values", () => {
        expect(() => checkConfig({ prot: 3000 }, "test")).toThrow("Unknown field 'prot' in test");
        expect(() => checkConfig({ port: "3000" }, "test")).toThrow("Invalid value of 'port' in test");
        expect(() => checkConfig({ port: 70000 }, "test")).toThrow("Invalid value of 'port'");
        expect(() => checkConfig([], "test")).toThrow("it must be an object");
        expect(() => getConfig(["--port", "abc"], {})).toThrow("Invalid value of 'port' in command line arguments");
        expect(() => getConfig([], { FOLIO_PORT: "0" })).toThrow("Invalid value of 'port' in env variables");
    });

    it("should keep the schema of the configuration file in sync with the default configuration", () => {
        const schema = JSON.parse(readFileSync(new URL("../schema/studio.schema.json", import.meta.url), "utf8"));
        const defaults = Object.fromEntries(Object.entries(schema.properties).filter(([key]) => key !== "$schema").map(([key, value]: any) => [key, value.default]));
        expect(defaults).toEqual(getConfig([], {}));
    });

    it("should fail when the configuration file does not exist or it is not valid JSON", () => {
        expect(() => readConfigFile(join(folder, "missing.json"))).toThrow("Unable to read the configuration file");
        expect(() => readConfigFile(writeConfig("invalid.json", "port: 3000"))).toThrow("Unable to read the configuration file");
    });
});

describe("storage", () => {
    it("should create, update, list and delete documents", () => {
        const storage = createStorage(":memory:");
        storage.create("doc1", { elements: [] }, { title: "First" });
        storage.update("doc1", null, { thumbnail: "abc" });
        expect(storage.get("doc1")).toEqual({ id: "doc1", value: { elements: [] }, metadata: { title: "First", thumbnail: "abc" } });
        expect(storage.list()).toEqual([{ id: "doc1", metadata: { title: "First", thumbnail: "abc" } }]);
        storage.delete("doc1");
        expect(storage.list()).toEqual([]);
    });

    it("should create the document when it is updated and it does not exist", () => {
        const storage = createStorage(":memory:");
        storage.update("preferences", { theme: "dark" }, {});
        expect(storage.get("preferences").value).toEqual({ theme: "dark" });
    });

    it("should fail with invalid or duplicated ids", () => {
        const storage = createStorage(":memory:");
        storage.create("doc1", {}, {});
        expect(() => storage.create("doc1", {}, {})).toThrow("Document already exists");
        expect(() => storage.get("../doc")).toThrow("Invalid document id");
        expect(() => storage.get("missing")).toThrow("Document not found");
    });
});

describe("server", () => {
    let server: Server | null = null;
    let url = "";

    beforeAll(async () => {
        server = createServer(createHandler({ token: "secret", database: ":memory:" }));
        await new Promise<void>(resolve => (server as Server).listen(0, "127.0.0.1", () => resolve()));
        const address: any = server.address();
        url = `http://127.0.0.1:${address.port}`;
    });

    afterAll(async () => {
        await new Promise(resolve => server?.close(resolve));
    });

    // @description send a request to the server with the access token
    const request = (path: string, options: RequestInit = {}, token: string = "secret") => {
        return fetch(url + path, {
            ...options,
            headers: {
                "Content-Type": "application/json",
                "X-Folio-Token": token,
                ...(options.headers || {}),
            },
        });
    };

    it("should return the status without the access token", async () => {
        const response = await fetch(url + "/status");
        expect(response.status).toBe(200);
        expect(await response.json()).toEqual({ data: { message: "ok" } });
    });

    it("should check the access token", async () => {
        expect((await request("/auth")).status).toBe(200);
        expect((await request("/auth", {}, "wrong")).status).toBe(401);
        expect((await fetch(url + "/auth", { headers: { Authorization: "Bearer secret" } })).status).toBe(200);
    });

    it("should require the access token in the storage api", async () => {
        expect((await request("/storage", {}, "wrong")).status).toBe(401);
    });

    it("should save and read documents", async () => {
        const created = await request("/storage", { method: "POST", body: JSON.stringify({ id: "doc1", value: { elements: [] }, metadata: { title: "Doc" } }) });
        expect(await created.json()).toEqual({ data: { id: "doc1" } });
        await request("/storage/doc1", { method: "PATCH", body: JSON.stringify({ value: { elements: [{ type: "text" }] } }) });
        const document = await (await request("/storage/doc1")).json();
        expect(document.data).toEqual({ id: "doc1", value: { elements: [{ type: "text" }] }, metadata: { title: "Doc" } });
        const list = await (await request("/storage")).json();
        expect(list.data).toEqual([{ id: "doc1", metadata: { title: "Doc" } }]);
        await request("/storage/doc1", { method: "DELETE" });
        expect((await request("/storage/doc1")).status).toBe(404);
    });

    it("should return an error with invalid JSON bodies", async () => {
        const response = await request("/storage", { method: "POST", body: "{invalid" });
        expect(response.status).toBe(400);
        expect(await response.json()).toEqual({ errors: [{ message: "Invalid JSON body" }] });
    });

    it("should return 404 for unknown routes", async () => {
        expect((await request("/unknown")).status).toBe(404);
    });
});

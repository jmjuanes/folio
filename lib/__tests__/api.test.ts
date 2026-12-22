import { jest, expect, describe, it, afterEach } from "@jest/globals";
import { createApiClient } from "../api.ts";

// create a fake response of fetch
const createResponse = (status: number, body: any, statusText: string = "") => ({
    ok: status >= 200 && status < 300,
    status: status,
    statusText: statusText,
    json: async () => {
        if (typeof body === "string") {
            throw new SyntaxError("Unexpected token '<'");
        }
        return body;
    },
});

// replace fetch with a function that returns the given response
const mockFetch = (implementation: () => Promise<any>) => {
    (globalThis as any).fetch = jest.fn(implementation);
};

describe("createApiClient", () => {
    const originalFetch = (globalThis as any).fetch;
    afterEach(() => {
        (globalThis as any).fetch = originalFetch;
    });

    it("should return the data field of the response", async () => {
        mockFetch(async () => createResponse(200, { data: { id: "doc1" } }));
        const api = createApiClient("/_api");
        expect(await api("GET", "/storage/doc1")).toEqual({ id: "doc1" });
    });

    it("should return a readable error when the server can not be reached", async () => {
        mockFetch(async () => {
            throw new TypeError("Failed to fetch");
        });
        const api = createApiClient("/_api");
        await expect(api("GET", "/auth")).rejects.toMatchObject({
            message: expect.stringContaining("Unable to reach the Folio server"),
            status: 0,
        });
    });

    it("should return the error message and the status of the server", async () => {
        mockFetch(async () => createResponse(401, { errors: [{ message: "Invalid access token" }] }));
        const api = createApiClient("/_api");
        await expect(api("GET", "/auth")).rejects.toMatchObject({
            message: "Invalid access token",
            status: 401,
        });
    });

    it("should return a readable error when the error response is not json", async () => {
        mockFetch(async () => createResponse(502, "<html>Bad Gateway</html>", "Bad Gateway"));
        const api = createApiClient("/_api");
        await expect(api("GET", "/auth")).rejects.toMatchObject({
            message: "The server responded with an error (502 Bad Gateway).",
            status: 502,
        });
    });

    it("should return an error when a successful response is not json", async () => {
        mockFetch(async () => createResponse(200, "<html>Login</html>"));
        const api = createApiClient("/_api");
        await expect(api("GET", "/auth")).rejects.toMatchObject({
            message: "The server returned an invalid response.",
            status: 200,
        });
    });
});

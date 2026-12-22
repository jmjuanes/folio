import { jest, expect, describe, it, beforeEach, afterEach } from "@jest/globals";
import { createHttpClient, TOKEN_KEY } from "../http.ts";

// replace fetch with a function that returns the given status
const mockFetch = (implementation: () => Promise<any>) => {
    (globalThis as any).fetch = jest.fn(implementation);
};

describe("createHttpClient", () => {
    const originalFetch = (globalThis as any).fetch;
    beforeEach(() => {
        window.localStorage.setItem(TOKEN_KEY, "saved-token");
    });
    afterEach(() => {
        (globalThis as any).fetch = originalFetch;
        window.localStorage.clear();
    });

    it("should resume the session with the saved token", async () => {
        mockFetch(async () => ({ ok: true, status: 200, json: async () => ({ data: {} }) }));
        const client = createHttpClient({});
        expect(await client.resume!()).toBe(true);
    });

    it("should remove the saved token if it is not valid", async () => {
        mockFetch(async () => ({
            ok: false,
            status: 401,
            json: async () => ({ errors: [{ message: "Invalid access token" }] }),
        }));
        const client = createHttpClient({});
        expect(await client.resume!()).toBe(false);
        expect(window.localStorage.getItem(TOKEN_KEY)).toBeNull();
    });

    it("should keep the saved token if the server can not be reached", async () => {
        mockFetch(async () => {
            throw new TypeError("Failed to fetch");
        });
        const client = createHttpClient({});
        await expect(client.resume!()).rejects.toThrow("Unable to reach the Folio server");
        expect(window.localStorage.getItem(TOKEN_KEY)).toBe("saved-token");
    });
});

import { createApiClient } from "../api.ts";
import type { ClientFactory } from "../types/client.ts";

export type HttpOptions = {
    // base path of the folio server api, that includes the auth (<host>/auth) and the storage (<host>/storage) apis
    host?: string;
};

// key where the access token is saved, so the session is resumed when the page is reloaded
export const TOKEN_KEY = "folio:token";

// client for the Folio server (see server.ts): it is protected with an access token
export const createHttpClient: ClientFactory = (options: HttpOptions) => {
    let token: string = "";
    const host = options?.host || "/_api";
    const authApi = createApiClient(host);
    const api = createApiClient(`${host}/storage`, {
        prepareOptions: (requestOptions: RequestInit) => {
            (requestOptions.headers as Record<string, string>)["Authorization"] = `Bearer ${token}`;
        },
    });
    return {
        fields: {
            token: {
                type: "password",
                label: "Access token",
                required: true,
                description: "The access token is printed in the logs of the server when it starts.",
            },
        },
        validateCredentials: async (credentials: any) => {
            if (!credentials?.token) {
                throw new Error("The access token is required.");
            }
        },
        // try to connect with the token saved in a previous session
        resume: async () => {
            token = window.localStorage.getItem(TOKEN_KEY) || "";
            if (!token) {
                return false;
            }
            try {
                await api("GET", "/status");
                return true;
            }
            catch (error) {
                // the saved token is not valid anymore (for example, the server token was changed)
                window.localStorage.removeItem(TOKEN_KEY);
                token = "";
                return false;
            }
        },
        connect: async (credentials: any) => {
            await authApi("POST", "/auth", { token: credentials?.token });
            token = credentials.token;
            window.localStorage.setItem(TOKEN_KEY, token);
        },
        close: async () => {
            token = "";
            window.localStorage.removeItem(TOKEN_KEY);
        },
        list: () => {
            return api("GET", "/");
        },
        get: (id: string) => {
            return api("GET", `/${encodeURIComponent(id)}`);
        },
        create: (id: string, data: any) => {
            return api("POST", "/", { ...data, id: id });
        },
        update: (id: string, data: any) => {
            return api("PATCH", `/${encodeURIComponent(id)}`, data);
        },
        delete: (id: string) => {
            return api("DELETE", `/${encodeURIComponent(id)}`);
        },
    };
};

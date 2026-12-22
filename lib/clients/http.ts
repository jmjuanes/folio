import { createApiClient } from "../api.ts";
import type { ClientFactory } from "../types/client.ts";

export type HttpOptions = {
    // base path of the folio server api, that includes the auth (<host>/auth) and the storage (<host>/storage) apis
    host?: string;
};

// key where the access token is saved, so the session is resumed when the page is reloaded
export const TOKEN_KEY = "folio:token";

// client for the Folio server (see studio.ts): it is protected with an access token
export const createHttpClient: ClientFactory = (options: HttpOptions) => {
    let token: string = "";
    const api = createApiClient(options?.host || "/_api", {
        prepareOptions: (requestOptions: RequestInit) => {
            // note: the token is not sent in the authorization header, because proxies like the web preview
            // of Google Cloud Shell or Google IAP use it for their own authentication
            (requestOptions.headers as Record<string, string>)["X-Folio-Token"] = token;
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
                await api("GET", "/auth");
                return true;
            }
            catch (error: any) {
                // the saved token is not valid anymore (for example, the server token was changed)
                if (error?.status === 401) {
                    window.localStorage.removeItem(TOKEN_KEY);
                    token = "";
                    return false;
                }
                // other errors (for example, the server is not reachable): keep the saved token,
                // so the session can be resumed when the page is reloaded
                throw error;
            }
        },
        // check that the access token is valid and save it for the next sessions
        connect: async (credentials: any) => {
            token = credentials?.token || "";
            try {
                await api("GET", "/auth");
            }
            catch (error) {
                token = "";
                throw error;
            }
            window.localStorage.setItem(TOKEN_KEY, token);
        },
        close: async () => {
            token = "";
            window.localStorage.removeItem(TOKEN_KEY);
        },
        list: () => {
            return api("GET", "/storage/");
        },
        get: (id: string) => {
            return api("GET", `/storage/${encodeURIComponent(id)}`);
        },
        create: (id: string, data: any) => {
            return api("POST", "/storage/", { ...data, id: id });
        },
        update: (id: string, data: any) => {
            return api("PATCH", `/storage/${encodeURIComponent(id)}`, data);
        },
        delete: (id: string) => {
            return api("DELETE", `/storage/${encodeURIComponent(id)}`);
        },
    };
};

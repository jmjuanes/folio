#!/usr/bin/env node
/// <reference types="node" />
// folio server: small storage API for folio studio, protected with an access token
// note: static files of the app are served by nginx, that also forwards the api requests to this server
// note: this file is executed directly with the native TypeScript support of node (strip-only mode),
// so it must not use enums or other non-erasable syntax, and it must only import node modules
import { createServer } from "node:http";
import { randomBytes, timingSafeEqual } from "node:crypto";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import type { IncomingMessage, ServerResponse } from "node:http";

export type ServerOptions = {
    // access token required to use the storage API
    token: string;
    // path to the sqlite database where documents are saved (":memory:" for an in-memory database)
    database: string;
};

// next handler, called when the request is not handled (for example, from the webpack dev server)
export type NextHandler = (error?: any) => void;

// maximum size of the body of a request (documents can include images)
const MAX_BODY_SIZE = 50 * 1024 * 1024;

// note: the global process is typed in globals.d.ts for the code of the browser, so we use the node type here
const { argv, env } = (globalThis as any).process as NodeJS.Process;

// valid document ids
const DOCUMENT_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;

// error with the http status code to send in the response
class HttpError extends Error {
    status: number;
    constructor(status: number, message: string) {
        super(message);
        this.status = status;
    }
}

// send a JSON response with the format expected by the api client of the app
const sendJson = (response: ServerResponse, status: number, body: any): void => {
    response.writeHead(status, {
        "Content-Type": "application/json; charset=utf-8",
    });
    response.end(JSON.stringify(body));
};

const sendError = (response: ServerResponse, status: number, message: string): void => {
    sendJson(response, status, {
        errors: [
            { message: message },
        ],
    });
};

// read the body of the request and parse it as JSON
const readBody = (request: IncomingMessage): Promise<any> => {
    return new Promise((resolveBody, rejectBody) => {
        const chunks: Buffer[] = [];
        let size = 0;
        request.on("data", (chunk: Buffer) => {
            size = size + chunk.length;
            if (size > MAX_BODY_SIZE) {
                rejectBody(new HttpError(413, "Request body too large"));
                request.destroy();
                return;
            }
            chunks.push(chunk);
        });
        request.on("end", () => {
            try {
                const text = Buffer.concat(chunks).toString("utf8");
                resolveBody(text ? JSON.parse(text) : {});
            }
            catch (error) {
                rejectBody(new HttpError(400, "Invalid JSON body"));
            }
        });
        request.on("error", rejectBody);
    });
};

// compare tokens in constant time
const isValidToken = (expected: string, token: any): boolean => {
    if (typeof token !== "string" || !token) {
        return false;
    }
    const a = Buffer.from(expected);
    const b = Buffer.from(token);
    return a.length === b.length && timingSafeEqual(a, b);
};

// get the access token of the request: the app sends it in the "X-Folio-Token" header, because proxies
// like the web preview of Google Cloud Shell or Google IAP use the authorization header for their own
// authentication; the "Authorization: Bearer <token>" header is also accepted (for example, for scripts)
const getRequestToken = (request: IncomingMessage): string => {
    const folioToken = request.headers["x-folio-token"];
    if (typeof folioToken === "string" && folioToken) {
        return folioToken.trim();
    }
    const header = request.headers["authorization"] || "";
    return header.startsWith("Bearer ") ? header.slice(7).trim() : "";
};

// parse a JSON column of the database
const parseJson = (text: any): any => {
    return typeof text === "string" && text ? JSON.parse(text) : {};
};

// @description storage of documents in a sqlite database
// the value and the metadata of each document are saved in different columns,
// so we can list all documents without reading the full content of each one
export const createStorage = (path: string) => {
    if (path !== ":memory:") {
        mkdirSync(dirname(resolve(path)), { recursive: true });
    }
    const db = new DatabaseSync(path);
    db.exec(`
        CREATE TABLE IF NOT EXISTS documents (
            id TEXT PRIMARY KEY,
            value TEXT NOT NULL DEFAULT '{}',
            metadata TEXT NOT NULL DEFAULT '{}'
        )
    `);
    const listStatement = db.prepare("SELECT id, metadata FROM documents");
    const getStatement = db.prepare("SELECT id, value, metadata FROM documents WHERE id = ?");
    const insertStatement = db.prepare("INSERT INTO documents (id, value, metadata) VALUES (?, ?, ?)");
    const upsertStatement = db.prepare(`
        INSERT INTO documents (id, value, metadata) VALUES (?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET value = excluded.value, metadata = excluded.metadata
    `);
    const deleteStatement = db.prepare("DELETE FROM documents WHERE id = ?");
    const checkId = (id: any): string => {
        if (typeof id !== "string" || !DOCUMENT_ID_REGEX.test(id)) {
            throw new HttpError(400, "Invalid document id");
        }
        return id;
    };
    return {
        list: () => {
            return listStatement.all().map((row: any) => {
                return {
                    id: row.id,
                    metadata: parseJson(row.metadata),
                };
            });
        },
        get: (id: string) => {
            const row: any = getStatement.get(checkId(id));
            if (!row) {
                throw new HttpError(404, "Document not found");
            }
            return {
                id: row.id,
                value: parseJson(row.value),
                metadata: parseJson(row.metadata),
            };
        },
        create: (id: string, value: any, metadata: any) => {
            if (getStatement.get(checkId(id))) {
                throw new HttpError(409, "Document already exists");
            }
            insertStatement.run(id, JSON.stringify(value || {}), JSON.stringify(metadata || {}));
        },
        // note: like the local client, the value is replaced (it always contains the full document), the metadata
        // is merged with the previous one, and the document is created if it does not exist (for example, the preferences)
        // note: queries are synchronous, so no other request can modify the document between the read and the write
        update: (id: string, value: any, metadata: any) => {
            const row: any = getStatement.get(checkId(id));
            const newValue = value || parseJson(row?.value);
            const newMetadata = Object.assign(parseJson(row?.metadata), metadata || {});
            upsertStatement.run(id, JSON.stringify(newValue), JSON.stringify(newMetadata));
        },
        delete: (id: string) => {
            deleteStatement.run(checkId(id));
        },
    };
};

// handle requests to the authentication API
// GET /auth: check that the access token of the request is valid
// note: there is no login, the access token is sent in the headers of every request
const handleAuth = async (request: IncomingMessage, response: ServerResponse, options: ServerOptions) => {
    if (request.method === "GET") {
        if (!isValidToken(options.token, getRequestToken(request))) {
            return sendError(response, 401, "Invalid access token");
        }
        return sendJson(response, 200, {
            data: {},
        });
    }
    return sendError(response, 404, "Not found");
};

// handle requests to the storage API: all requests need the access token
// GET /storage/, POST /storage/, GET|PATCH|DELETE /storage/:id
const handleStorage = async (request: IncomingMessage, response: ServerResponse, options: ServerOptions, storage: ReturnType<typeof createStorage>, path: string) => {
    if (!isValidToken(options.token, getRequestToken(request))) {
        return sendError(response, 401, "Unauthorized");
    }
    const id = decodeURIComponent(path.replace(/^\//, ""));
    if (request.method === "GET" && !id) {
        return sendJson(response, 200, {
            data: await storage.list(),
        });
    }
    if (request.method === "POST" && !id) {
        const body = await readBody(request);
        await storage.create(body?.id, body?.value, body?.metadata);
        return sendJson(response, 200, {
            data: {
                id: body.id,
            },
        });
    }
    if (request.method === "GET" && id) {
        return sendJson(response, 200, {
            data: await storage.get(id),
        });
    }
    if (request.method === "PATCH" && id) {
        const body = await readBody(request);
        await storage.update(id, body?.value, body?.metadata);
        return sendJson(response, 200, {
            data: {},
        });
    }
    if (request.method === "DELETE" && id) {
        await storage.delete(id);
        return sendJson(response, 200, {
            data: {},
        });
    }
    return sendError(response, 404, "Not found");
};

// @description create the request handler of the folio server
// it can be used as a middleware: requests that are not handled are passed to the next handler
export const createHandler = (options: ServerOptions) => {
    const storage = createStorage(options.database);
    return async (request: IncomingMessage, response: ServerResponse, next?: NextHandler): Promise<void> => {
        const path = new URL(request.url || "/", "http://localhost").pathname;
        try {
            // GET /status: public endpoint to check that the server is running (for example, for health checks)
            if (path === "/status" && request.method === "GET") {
                return sendJson(response, 200, {
                    data: {
                        message: "ok",
                    },
                });
            }
            if (path === "/auth") {
                return await handleAuth(request, response, options);
            }
            if (path === "/storage" || path.startsWith("/storage/")) {
                return await handleStorage(request, response, options, storage, path.slice(8));
            }
            if (typeof next === "function") {
                return next();
            }
            sendError(response, 404, "Not found");
        }
        catch (error: any) {
            if (error instanceof HttpError) {
                return sendError(response, error.status, error.message);
            }
            console.error(error);
            sendError(response, 500, "Internal server error");
        }
    };
};

// start the server when this file is executed directly
// usage: node server.ts [--port 8080] [--database ./data/folio.db] [--token <token>]
// options can be also provided with the FOLIO_PORT, FOLIO_DATABASE and FOLIO_TOKEN env variables
if (argv[1] && resolve(argv[1]) === fileURLToPath(import.meta.url)) {
    const { values } = parseArgs({
        args: argv.slice(2),
        options: {
            port: { type: "string", short: "p" },
            database: { type: "string" },
            token: { type: "string" },
        },
    });
    const port = Number(values.port || env.FOLIO_PORT || 8080);
    const token = values.token || env.FOLIO_TOKEN || "";
    const options: ServerOptions = {
        // if no token is provided, a new one is generated every time the server starts
        token: token || randomBytes(24).toString("hex"),
        database: values.database || env.FOLIO_DATABASE || "data/folio.db",
    };
    createServer(createHandler(options)).listen(port, () => {
        console.log(`[folio] server listening on http://localhost:${port}`);
        console.log(`[folio] documents saved in ${options.database}`);
        if (!token) {
            console.log(`[folio] access token: ${options.token}`);
        }
    });
}

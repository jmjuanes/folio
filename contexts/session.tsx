import { createContext, useContext, useCallback, useMemo, useState } from "react";
import profile from "@profile";
import { createClientFromProfile } from "../lib/clients/index.ts";
import type { JSX, PropsWithChildren } from "react";
import type { Client } from "../lib/types/client.ts";

// idle: no module has requested the session yet
// restoring: looking for a previous session
// disconnected: waiting for the user to provide the credentials
// connecting: credentials sent, waiting for the client
// connected: the client is ready to be used
export type SessionStatus = "idle" | "restoring" | "disconnected" | "connecting" | "connected";

export type Session = {
    status: SessionStatus;
    error: Error | null;
    // fields requested by the client of this installation to connect
    fields: Record<string, any>;
    // client instance, only available when the session is connected
    client: Client | null;
    // try to restore the session without asking anything to the user
    resume: () => Promise<void>;
    connect: (credentials?: any) => Promise<void>;
    disconnect: () => Promise<void>;
};

const SessionContext = createContext<Session>({} as Session);

// @description hook to manage the session
export const useSession = (): Session => {
    return useContext(SessionContext);
};

// try to restore a previous session without asking anything to the user
// a client can implement resume() to decide it (for example, checking a cookie session).
// Clients that do not need any input are connected automatically
const resumeSession = async (client: Client): Promise<boolean> => {
    if (typeof client.resume === "function") {
        return client.resume();
    }
    // if no fields are required for configuring the client, connect it directly
    if (Object.keys(client.fields).length === 0) {
        await client.connect();
        return true;
    }
    // other case, resume can not be performed
    return Promise.resolve(false);
};

// @description session provider
export const SessionProvider = (props: PropsWithChildren): JSX.Element => {
    const client = useMemo(() => createClientFromProfile(profile), []);
    const [status, setStatus] = useState<SessionStatus>("idle");
    const [error, setError] = useState<Error | null>(null);

    // note: the session is not restored when the app is loaded, but the first time that
    // a module needs it, so pages like the landing do not connect the client
    const resume = useCallback(async () => {
        setStatus("restoring");
        setError(null);
        try {
            const resumed = await resumeSession(client);
            setStatus(resumed ? "connected" : "disconnected");
        }
        catch (error: any) {
            // the client could not be connected (for example, the server is not reachable)
            setError(error);
            setStatus("disconnected");
        }
    }, [client]);

    const connect = useCallback(async (credentials: any = {}) => {
        setStatus("connecting");
        setError(null);
        try {
            if (typeof client.validateCredentials === "function") {
                await client.validateCredentials(credentials);
            }
            await client.connect(credentials);
            // window.localStorage.setItem(SESSION_KEY, JSON.stringify({ credentials }));
            setStatus("connected");
        }
        catch (error: any) {
            setError(error);
            setStatus("disconnected");
        }
    }, [client]);

    const disconnect = useCallback(async () => {
        await client.close();
        // window.localStorage.removeItem(SESSION_KEY);
        setStatus("disconnected");
    }, [client]);

    const session = useMemo<Session>(() => ({
        status: status,
        error: error,
        fields: client.fields || {},
        client: status === "connected" ? client : null,
        resume: resume,
        connect: connect,
        disconnect: disconnect,
    }), [status, error, client, resume, connect, disconnect]);

    return (
        <SessionContext.Provider value={session}>
            {props.children}
        </SessionContext.Provider>
    );
};

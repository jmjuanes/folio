import { Fragment, useState, useCallback, useEffect } from "react";
import { ExclamationCircleIcon } from "mochicons/react";
import { Centered } from "./ui/centered.tsx";
import { Button, ButtonVariant } from "./ui/button.tsx";
import { FullscreenLoading } from "./loading.jsx";
import { useSession } from "../contexts/session.tsx";
import { getConfig } from "../lib/config.ts";
import type { JSX, PropsWithChildren, FormEvent } from "react";

export type ConnectionFieldProps = {
    name: string;
    field: {
        type?: string;
        label?: string;
        description?: string;
    };
    value?: string;
    autoFocus?: boolean;
    disabled?: boolean;
    onChange: (value: string) => void;
};

// @description field of the connection form, declared by the client (for example, the access token)
export const ConnectionField = (props: ConnectionFieldProps): JSX.Element => {
    return (
        <label className="flex flex-col gap-1">
            <span className="text-sm font-medium text-gray-900">{props.field.label}</span>
            <input
                type={props.field.type || "text"}
                name={props.name}
                autoFocus={props.autoFocus}
                autoComplete={props.field.type === "password" ? "current-password" : "off"}
                disabled={props.disabled}
                className="w-full px-3 h-10 rounded-lg outline-0 text-sm bg-white border-1 border-gray-200 text-gray-900 focus:border-gray-400"
                value={props.value || ""}
                onChange={event => props.onChange(event.target.value)}
            />
            {!!props.field.description && (
                <span className="text-xs text-gray-500">{props.field.description}</span>
            )}
        </label>
    );
};

// @description content of the connection form, with the texts configured in the profile ("ui.connection.*")
export const ConnectionContent = (): JSX.Element => {
    const session = useSession();
    const [credentials, setCredentials] = useState<Record<string, string>>({});
    const fields = session.fields || {};
    const description = getConfig("ui.connection.description");

    // submit form -> send the credentials object to the session.connect
    // note: using a form allows to connect with the enter key, and helps password managers
    const handleSubmit = useCallback((event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        session.connect(credentials);
    }, [session.connect, credentials]);

    // disable buttons and input elements when the session status is connecting
    const isConnecting = session.status === "connecting";

    return (
        <form className="w-full max-w-sm p-4" onSubmit={handleSubmit}>
            <div className="font-bold text-5xl leading-none select-none">
                <span>{getConfig("ui.connection.title")}</span>
            </div>
            {!!description && (
                <div className="mt-4 text-gray-600">
                    <span>{description}</span>
                </div>
            )}
            {Object.keys(fields).length > 0 && (
                <div className="flex flex-col gap-4 mt-6">
                    {Object.keys(fields).map((name, index) => (
                        <ConnectionField
                            key={name}
                            name={name}
                            field={fields[name]}
                            value={credentials[name]}
                            autoFocus={index === 0}
                            disabled={isConnecting}
                            onChange={(value: string) => {
                                setCredentials(prevData => {
                                    return { ...prevData, [name]: value };
                                });
                            }}
                        />
                    ))}
                </div>
            )}
            <Button disabled={isConnecting} variant={ButtonVariant.PRIMARY} className="w-full mt-6">
                <span>{isConnecting ? "Connecting..." : "Connect"}</span>
            </Button>
            {session.error && (
                <div className="mt-3 flex items-center justify-center gap-1 text-xs text-red-500" role="alert">
                    <div className="flex items-center leading-none">
                        <ExclamationCircleIcon />
                    </div>
                    <div className="leading-none">{session.error.message}</div>
                </div>
            )}
        </form>
    );
};

// @description connection screen, displayed in the full screen instead of the content
export const Connection = (): JSX.Element => {
    return (
        <Centered className="fixed top-0 left-0 h-full w-full">
            <ConnectionContent />
        </Centered>
    );
};

// @description connect the client of the profile before rendering the content
// usage: wrap the content that needs to read or save documents (for example, the board)
export const ConnectionGuardian = (props: PropsWithChildren): JSX.Element => {
    const session = useSession();

    // first module that needs the session: try to restore it
    useEffect(() => {
        if (session.status === "idle") {
            session.resume();
        }
    }, [session.status]);

    // wait until we know if the session can be restored
    if (session.status === "idle" || session.status === "restoring") {
        return (
            <FullscreenLoading />
        );
    }

    // the client requests some credentials to connect, or it could not be connected
    if (session.status !== "connected") {
        return (
            <Connection />
        );
    }

    return (
        <Fragment>
            {props.children}
        </Fragment>
    );
};

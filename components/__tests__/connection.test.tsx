import { jest, expect, describe, it, beforeEach } from "@jest/globals";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";

// the client is mocked, so we can decide if it requests credentials to connect
const client: { fields: any; connect: any; close: any } = { fields: {}, connect: null, close: null };
jest.unstable_mockModule("../../lib/clients/index.ts", () => ({
    createClientFromProfile: () => client,
}));

const { SessionProvider, useSession } = await import("../../contexts/session.tsx");
const { ConnectionGuardian } = await import("../connection.tsx");

// render the status of the session
const SessionStatus = () => {
    return (
        <div>status:{useSession().status}</div>
    );
};

describe("<ConnectionGuardian />", () => {
    beforeEach(() => {
        client.fields = {};
        client.connect = jest.fn(() => Promise.resolve());
        client.close = jest.fn(() => Promise.resolve());
    });

    it("should not connect the client if no guardian is rendered", async () => {
        render(
            <SessionProvider>
                <SessionStatus />
            </SessionProvider>
        );
        expect(screen.getByText("status:idle")).not.toBeNull();
        expect(client.connect).not.toHaveBeenCalled();
    });

    it("should connect the client only once and render the content", async () => {
        const { rerender } = render(
            <SessionProvider>
                <ConnectionGuardian>
                    <div>content</div>
                </ConnectionGuardian>
            </SessionProvider>
        );
        await waitFor(() => {
            expect(screen.getByText("content")).not.toBeNull();
        });
        // render a new guardian, for example when navigating to another module
        rerender(
            <SessionProvider>
                <ConnectionGuardian>
                    <div>other content</div>
                </ConnectionGuardian>
            </SessionProvider>
        );
        expect(screen.getByText("other content")).not.toBeNull();
        expect(client.connect).toHaveBeenCalledTimes(1);
    });

    it("should display the connection form if the client requests credentials", async () => {
        client.fields = { token: { label: "Token" } };
        render(
            <SessionProvider>
                <ConnectionGuardian>
                    <div>content</div>
                </ConnectionGuardian>
            </SessionProvider>
        );
        // the connection form displays a "Connect" button
        await waitFor(() => {
            expect(screen.getByText("Connect")).not.toBeNull();
        });
        expect(screen.queryByText("content")).toBeNull();
    });

    it("should display the connection form if the client can not be connected", async () => {
        client.connect = jest.fn(() => Promise.reject(new Error("Server not reachable")));
        render(
            <SessionProvider>
                <ConnectionGuardian>
                    <div>content</div>
                </ConnectionGuardian>
            </SessionProvider>
        );
        await waitFor(() => {
            expect(screen.getByText("Connect")).not.toBeNull();
        });
    });

    it("should connect with the credentials when the form is submitted", async () => {
        client.fields = { token: { type: "password", label: "Access token" } };
        render(
            <SessionProvider>
                <ConnectionGuardian>
                    <div>content</div>
                </ConnectionGuardian>
            </SessionProvider>
        );
        const input = await screen.findByLabelText("Access token");
        fireEvent.change(input, { target: { value: "12345" } });
        // note: submitting the form is the same as pressing enter in the input
        fireEvent.submit(input.closest("form") as HTMLFormElement);
        await waitFor(() => {
            expect(screen.getByText("content")).not.toBeNull();
        });
        expect(client.connect).toHaveBeenCalledWith({ token: "12345" });
    });

    it("should display the texts of the configuration and the error of the connection", async () => {
        client.fields = { token: { type: "password", label: "Access token" } };
        client.connect = jest.fn(() => Promise.reject(new Error("Invalid access token")));
        render(
            <SessionProvider>
                <ConnectionGuardian>
                    <div>content</div>
                </ConnectionGuardian>
            </SessionProvider>
        );
        // texts configured in the development profile ("ui.connection.*")
        expect(await screen.findByText(/Enter the access token/)).not.toBeNull();
        fireEvent.submit(screen.getByLabelText("Access token").closest("form") as HTMLFormElement);
        await waitFor(() => {
            expect(screen.getByRole("alert").textContent).toBe("Invalid access token");
        });
    });
});

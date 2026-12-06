import { jest, expect, describe, it } from "@jest/globals";
import { act, render, screen, waitFor } from "@testing-library/react";

// the session is mocked, so we can decide which client is connected
const session: { client: any } = { client: null };
jest.unstable_mockModule("../session.tsx", () => ({
    useSession: () => session,
}));

const { StorageProvider, useStorage } = await import("../storage.tsx");

// render the state of the storage
const StorageState = () => {
    const storage = useStorage();
    return (
        <div data-testid="state">
            {storage.ready ? "ready" : "loading"}:{storage.documents.map(entry => entry.id).join(",")}
        </div>
    );
};

describe("<StorageProvider />", () => {
    it("should not be ready while the client is not connected", async () => {
        session.client = null;
        render(
            <StorageProvider>
                <StorageState />
            </StorageProvider>
        );
        // wait a bit to make sure that no pending update marks the storage as ready
        await act(async () => {
            await new Promise(resolve => setTimeout(resolve, 10));
        });
        expect(screen.getByTestId("state").textContent).toBe("loading:");
    });

    it("should load documents sorted by the last edited first", async () => {
        session.client = {
            list: async () => ([
                { id: "doc1", metadata: { updated_at: 1 } },
                { id: "preferences", metadata: { updated_at: 5 } },
                { id: "doc2", metadata: { updated_at: 2 } },
            ]),
            get: async () => ({ value: {} }),
        };
        render(
            <StorageProvider>
                <StorageState />
            </StorageProvider>
        );
        await waitFor(() => {
            expect(screen.getByTestId("state").textContent).toBe("ready:doc2,doc1");
        });
    });
});

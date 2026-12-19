import { jest, expect, describe, it, beforeEach } from "@jest/globals";
import { render, screen, fireEvent } from "@testing-library/react";

// storage, session and toaster are mocked, so the sidebar can be rendered without a client
const storage: any = {};
jest.unstable_mockModule("../../contexts/storage.tsx", () => ({
    useStorage: () => storage,
}));
jest.unstable_mockModule("../../contexts/session.tsx", () => ({
    useSession: () => ({ fields: {}, disconnect: jest.fn() }),
}));
jest.unstable_mockModule("../../contexts/toaster.tsx", () => ({
    useToaster: () => ({ success: jest.fn(), error: jest.fn() }),
}));

// configuration is also mocked, to test the quotas
const config: any = {};
jest.unstable_mockModule("../../lib/config.ts", () => ({
    getConfig: (key: string) => config[key],
}));

const { RouterProvider } = await import("../../contexts/router.tsx");
const { SurfaceProvider, SurfaceOutlet } = await import("../../contexts/surface.tsx");
const { Sidebar } = await import("../sidebar.tsx");

// render the sidebar, with the document 'doc1' opened
const renderSidebar = () => {
    render(
        <RouterProvider mode="memory" initialLocation="doc1">
            <SurfaceProvider>
                <Sidebar />
                <SurfaceOutlet />
            </SurfaceProvider>
        </RouterProvider>
    );
};

describe("<Sidebar />", () => {
    beforeEach(() => {
        config["quotas.maxDocuments"] = null;
        storage.documents = [
            { id: "doc1", metadata: { name: "Board 1", updated_at: Date.now() } },
            { id: "doc2", metadata: { name: "Board 2", updated_at: new Date(2020, 0, 1).getTime() } },
        ];
    });

    it("should display the documents grouped by the date of the last edition", () => {
        renderSidebar();
        expect(screen.getByText("Today")).not.toBeNull();
        expect(screen.getByText("Older")).not.toBeNull();
        expect(screen.getByText("Board 1")).not.toBeNull();
        expect(screen.getByText("Board 2")).not.toBeNull();
    });

    it("should mark the opened document as active", () => {
        renderSidebar();
        expect(screen.getByTitle("Board 1").className).toContain("bg-gray-200 text-gray-950");
        expect(screen.getByTitle("Board 2").className).not.toContain("bg-gray-200 text-gray-950");
    });

    it("should hide the documents when the sidebar is collapsed", () => {
        renderSidebar();
        fireEvent.click(screen.getByTitle("Collapse sidebar"));
        expect(screen.queryByText("Board 1")).toBeNull();
        expect(screen.queryByText("New board")).toBeNull();
        expect(screen.getByTitle("New board")).not.toBeNull();
        expect(screen.getByTitle("Expand sidebar")).not.toBeNull();
    });

    it("should disable new boards and import when the maximum number of documents is reached", () => {
        config["quotas.maxDocuments"] = 2;
        renderSidebar();
        expect(screen.getByTitle("New board").className).toContain("cursor-not-allowed");
        expect(screen.getByTitle("Import").className).toContain("cursor-not-allowed");
        expect(screen.getByText("This version of Folio is limited to 2 boards.")).not.toBeNull();
    });
});

import { jest, expect, describe, it, beforeEach } from "@jest/globals";
import { render, screen } from "@testing-library/react";
import { RouterProvider } from "../../contexts/router.tsx";
import { SurfaceProvider } from "../../contexts/surface.tsx";

// storage and app actions are mocked, so we can decide the documents to display
const storage: any = { ready: true, documents: [] };
jest.unstable_mockModule("../../contexts/storage.tsx", () => ({
    useStorage: () => storage,
}));
jest.unstable_mockModule("../../hooks/use-app.ts", () => ({
    useApp: () => ({}),
}));

const { FilesContent } = await import("../modules/files.tsx");

// render the list of files
// note: the surface is provided by the dashboard, and it is needed to display dialogs
const renderFiles = () => {
    return render(
        <RouterProvider>
            <SurfaceProvider>
                <FilesContent />
            </SurfaceProvider>
        </RouterProvider>
    );
};

describe("<FilesContent />", () => {
    beforeEach(() => {
        storage.ready = true;
        storage.documents = [];
    });

    it("should display a link to the board for each document", () => {
        storage.documents = [
            { id: "doc1", metadata: { name: "Doc 1", updated_at: Date.now() } },
            { id: "doc2", metadata: { name: "Doc 2", updated_at: Date.now() } },
        ];
        renderFiles();
        expect(screen.getByText("Doc 1").closest("a")?.getAttribute("href")).toBe("./board#doc1");
        expect(screen.getByText("Doc 2").closest("a")?.getAttribute("href")).toBe("./board#doc2");
    });

    it("should display a message if there are no documents", () => {
        renderFiles();
        expect(screen.getByText(/You do not have any documents yet/)).not.toBeNull();
    });

    it("should not display the list until the storage is ready", () => {
        storage.ready = false;
        storage.documents = [
            { id: "doc1", metadata: { name: "Doc 1" } },
        ];
        renderFiles();
        expect(screen.queryByText("Doc 1")).toBeNull();
    });
});

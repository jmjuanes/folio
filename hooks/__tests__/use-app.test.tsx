import { jest, expect, describe, it, beforeEach } from "@jest/globals";
import { renderHook } from "@testing-library/react";

// storage and router are mocked, so we can check the calls of each action
const storage: any = {};
const navigate = jest.fn();
let location = "";
jest.unstable_mockModule("../../contexts/storage.tsx", () => ({
    useStorage: () => storage,
}));
jest.unstable_mockModule("../../contexts/router.tsx", () => ({
    useLocation: () => location,
    useNavigate: () => navigate,
}));

// configuration and file picker are also mocked, to test the quotas and the import
const config: any = {};
jest.unstable_mockModule("../../lib/config.ts", () => ({
    getConfig: (key: string) => config[key],
}));
const imported = { title: "Imported", document: { elements: [{ type: "text" }] } };
jest.unstable_mockModule("../../lib/json.ts", () => ({
    loadFromJson: () => Promise.resolve(imported),
    saveAsJson: jest.fn(() => Promise.resolve()),
}));

const { useApp } = await import("../use-app.ts");

describe("useApp", () => {
    beforeEach(() => {
        navigate.mockClear();
        location = "doc1";
        config["quotas.maxDocuments"] = null;
        storage.documents = [
            { id: "doc1", metadata: { name: "Doc 1" } },
        ];
        storage.createDocument = jest.fn(() => Promise.resolve("doc2"));
        storage.getDocument = jest.fn(() => Promise.resolve({ elements: [] }));
        storage.updateMetadata = jest.fn(() => Promise.resolve());
        storage.deleteDocument = jest.fn(() => Promise.resolve());
    });

    it("should create a new document and open it in the board", async () => {
        const { result } = renderHook(() => useApp());
        await result.current.createDocument();
        expect(storage.createDocument).toHaveBeenCalledWith({}, { name: "Untitled" });
        expect(navigate).toHaveBeenCalledWith("doc2");
    });

    it("should open the last edited document", async () => {
        location = "";
        storage.documents = [
            { id: "doc2", metadata: { name: "Doc 2" } },
            { id: "doc1", metadata: { name: "Doc 1" } },
        ];
        const { result } = renderHook(() => useApp());
        await result.current.openLastEditedDocument();
        expect(navigate).toHaveBeenCalledWith("doc2");
        expect(storage.createDocument).not.toHaveBeenCalled();
    });

    it("should create a new document when there are no documents", async () => {
        location = "";
        storage.documents = [];
        const { result } = renderHook(() => useApp());
        await result.current.openLastEditedDocument();
        expect(storage.createDocument).toHaveBeenCalledTimes(1);
        expect(navigate).toHaveBeenCalledWith("doc2");
    });

    it("should return the error if the new document can not be created", async () => {
        location = "";
        storage.documents = [];
        storage.createDocument = jest.fn(() => Promise.reject(new Error("Storage not available")));
        const { result } = renderHook(() => useApp());
        await expect(result.current.openLastEditedDocument()).rejects.toThrow("Storage not available");
        expect(navigate).not.toHaveBeenCalled();
    });

    it("should rename a document updating only its metadata", async () => {
        const { result } = renderHook(() => useApp());
        await result.current.renameDocument("doc1", "New name");
        expect(storage.updateMetadata).toHaveBeenCalledWith("doc1", { name: "New name" });
    });

    it("should duplicate a document without opening it", async () => {
        const { result } = renderHook(() => useApp());
        await result.current.duplicateDocument("doc1");
        expect(storage.createDocument).toHaveBeenCalledWith({ elements: [] }, { name: "Copy of Doc 1" });
        expect(navigate).not.toHaveBeenCalled();
    });

    it("should delete a document", async () => {
        const { result } = renderHook(() => useApp());
        await result.current.deleteDocument("doc1");
        expect(storage.deleteDocument).toHaveBeenCalledWith("doc1");
    });

    it("should open the last edited document when the opened document is deleted", async () => {
        const { result } = renderHook(() => useApp());
        await result.current.deleteDocument("doc1");
        expect(navigate).toHaveBeenCalledWith("");
    });

    it("should not change the opened document when another document is deleted", async () => {
        const { result } = renderHook(() => useApp());
        await result.current.deleteDocument("doc3");
        expect(navigate).not.toHaveBeenCalled();
    });

    it("should import a file as a new document", async () => {
        const { result } = renderHook(() => useApp());
        await result.current.importDocument();
        expect(storage.createDocument).toHaveBeenCalledWith(imported.document, { name: "Imported" });
        expect(navigate).toHaveBeenCalledWith("doc2");
    });

    describe("with a maximum number of documents", () => {
        beforeEach(() => {
            config["quotas.maxDocuments"] = 1;
        });

        it("should not allow to create more documents when the limit is reached", async () => {
            const { result } = renderHook(() => useApp());
            expect(result.current.canCreateDocument).toBe(false);
            await result.current.createDocument();
            await result.current.duplicateDocument("doc1");
            await result.current.importDocument();
            expect(storage.createDocument).not.toHaveBeenCalled();
        });

        it("should allow to create documents while the limit is not reached", async () => {
            storage.documents = [];
            const { result } = renderHook(() => useApp());
            expect(result.current.canCreateDocument).toBe(true);
            await result.current.createDocument();
            expect(storage.createDocument).toHaveBeenCalled();
        });
    });
});

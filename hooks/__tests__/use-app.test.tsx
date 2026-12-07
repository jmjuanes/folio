import { jest, expect, describe, it, beforeEach } from "@jest/globals";
import { renderHook } from "@testing-library/react";

// storage and router are mocked, so we can check the calls of each action
const storage: any = {};
const navigate = jest.fn();
jest.unstable_mockModule("../../contexts/storage.tsx", () => ({
    useStorage: () => storage,
}));
jest.unstable_mockModule("../../contexts/router.tsx", () => ({
    useNavigate: () => navigate,
}));

const { useApp } = await import("../use-app.ts");

describe("useApp", () => {
    beforeEach(() => {
        navigate.mockClear();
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
        expect(navigate).toHaveBeenCalledWith("./board#doc2");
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
});

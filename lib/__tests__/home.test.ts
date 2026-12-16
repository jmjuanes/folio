import { describe, it, expect } from "@jest/globals";
import { getModuleDocument } from "../home.ts";

describe("getModuleDocument", () => {
    // note: documents are sorted by the last edited first
    const documents = [
        { id: "p1", metadata: { type: "presentation" as const, updated_at: 3 } },
        { id: "b1", metadata: { type: "board" as const, updated_at: 2 } },
        { id: "board", metadata: { type: "board" as const, updated_at: 1 } },
    ];

    it("should return the fixed document of the module", () => {
        const module = { type: "board" as const, path: "/board", options: { documentId: "board" } };
        expect(getModuleDocument(module, documents)?.id).toBe("board");
    });

    it("should return null if the fixed document does not exist yet", () => {
        const module = { type: "board" as const, path: "/board", options: { documentId: "board" } };
        expect(getModuleDocument(module, [])).toBeNull();
    });

    it("should return the last edited document of the type of the module", () => {
        const module = { type: "board" as const, path: "/board" };
        expect(getModuleDocument(module, documents)?.id).toBe("b1");
    });

    it("should consider the documents without type as boards", () => {
        const module = { type: "board" as const, path: "/board" };
        expect(getModuleDocument(module, [{ id: "old", metadata: {} }])?.id).toBe("old");
    });
});

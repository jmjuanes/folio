import { jest, describe, it, expect } from "@jest/globals";

jest.unstable_mockModule("browser-fs-access", () => ({
    fileOpen: jest.fn(),
    fileSave: jest.fn(),
}));

const { VERSION, MIME_TYPES } = await import("../../constants.ts");
const { createFolioFile, parseFolioFile, getFileName } = await import("../json.ts");

describe("getFileName", () => {
    it("should generate the name of the file from the title", () => {
        expect(getFileName("My Board")).toBe("myboard");
    });

    it("should use 'untitled' if there is no title", () => {
        expect(getFileName()).toBe("untitled");
        expect(getFileName("   ")).toBe("untitled");
    });
});

describe("createFolioFile", () => {
    it("should include the type, the title and the document", () => {
        const file = createFolioFile({ version: VERSION, elements: [], background: "#fff" }, "My board");
        expect(file).toEqual({
            type: MIME_TYPES.FOLIO,
            title: "My board",
            version: VERSION,
            elements: [],
            background: "#fff",
        });
    });

    it("should keep the version of documents saved with older versions", () => {
        const file = createFolioFile({ version: "15" } as any);
        expect(file.version).toBe("15");
        expect(file.title).toBe("Untitled");
    });
});

describe("parseFolioFile", () => {
    it("should return the title and the document", async () => {
        const result = await parseFolioFile({ type: MIME_TYPES.FOLIO, title: "My board", version: VERSION, elements: [], grid: true });
        expect(result).toEqual({
            title: "My board",
            document: { version: VERSION, elements: [], grid: true },
        });
    });

    it("should migrate documents saved with an older version", async () => {
        const result = await parseFolioFile({
            type: MIME_TYPES.FOLIO,
            title: "Old board",
            version: "15",
            pages: [{ id: "p1", title: "Page 1" }],
            elements: [{ id: "a", type: "note", page: "p1", noteText: "Hi", x1: 0, y1: 0 }],
            appState: { grid: true },
        });
        expect(result.title).toBe("Old board");
        expect(result.document.version).toBe(VERSION);
        expect(result.document).not.toHaveProperty("grid");
        expect(result.document.elements?.[0]).toMatchObject({ id: "a", text: "Hi" });
    });

    it("should be able to read the files created with createFolioFile", async () => {
        const document = { version: VERSION, pages: [{ id: "p1" }], elements: [], assets: {}, grid: false };
        const result = await parseFolioFile(JSON.parse(JSON.stringify(createFolioFile(document, "Board"))));
        expect(result).toEqual({ title: "Board", document: document });
    });
});

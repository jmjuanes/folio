import { expect, describe, it } from "@jest/globals";
import { getModuleFromPathname, getModuleUrl, getPathUrl } from "../modules.ts";

// note: tests use the development profile, where the landing module is served in "/"
// and the board module in "/board"
describe("getModuleFromPathname", () => {
    it("should return the main module for the root of the app", () => {
        expect(getModuleFromPathname("/")?.type).toBe("landing");
        expect(getModuleFromPathname("/index.html")?.type).toBe("landing");
        expect(getModuleFromPathname("/folio/")?.type).toBe("landing");
    });

    it("should return the module that matches the last segment of the pathname", () => {
        expect(getModuleFromPathname("/board")?.type).toBe("board");
        expect(getModuleFromPathname("/board.html")?.type).toBe("board");
        expect(getModuleFromPathname("/folio/board")?.type).toBe("board");
    });

    it("should return null if the pathname does not match any module", () => {
        expect(getModuleFromPathname("/unknown")).toBeNull();
        expect(getModuleFromPathname("/folio")).toBeNull();
    });
});

describe("getModuleUrl", () => {
    it("should return a relative url with the hash", () => {
        expect(getModuleUrl("board", "abc")).toBe("./board#abc");
        expect(getModuleUrl("landing")).toBe("./");
    });

    it("should return null if the module is not enabled", () => {
        // note: all module types are enabled in the development profile, so we use a future one
        expect(getModuleUrl("presentations" as any)).toBeNull();
    });
});

describe("getPathUrl", () => {
    it("should return a relative url of the given path", () => {
        expect(getPathUrl("/")).toBe("./");
        expect(getPathUrl("/files")).toBe("./files");
        expect(getPathUrl("/board", "abc")).toBe("./board#abc");
    });
});

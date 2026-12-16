import { expect, describe, it } from "@jest/globals";
import { getAppUrl, getModuleFromPathname, getModuleMetadata, getModules, getModuleUrl, getPathUrl } from "../modules.ts";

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

describe("getModules", () => {
    it("should return all the modules of the given type", () => {
        expect(getModules("board").map(module => module.path)).toEqual(["/board"]);
    });

    it("should return an empty list if the module is not enabled", () => {
        expect(getModules("presentations" as any)).toEqual([]);
    });
});

describe("getAppUrl", () => {
    it("should return the url of the home module when it is enabled", () => {
        expect(getAppUrl()).toBe("./app");
    });
});

describe("getPathUrl", () => {
    it("should return a relative url of the given path", () => {
        expect(getPathUrl("/")).toBe("./");
        expect(getPathUrl("/files")).toBe("./files");
        expect(getPathUrl("/board", "abc")).toBe("./board#abc");
    });
});

describe("getModuleMetadata", () => {
    it("should include the title of the module before the title of the site", () => {
        expect(getModuleMetadata(getModuleFromPathname("/board")).title).toBe("Board - Folio");
    });

    it("should use the metadata of the site when there is no module", () => {
        const metadata = getModuleMetadata(null);
        expect(metadata.title).toBe("Folio");
        expect(metadata.description).toContain("infinite canvas");
    });

    it("should use the description of the module if it is defined", () => {
        const module = { type: "board", path: "/board", description: "Custom description" } as const;
        expect(getModuleMetadata(module).description).toBe("Custom description");
    });

    it("should not include urls if the url of the site is not defined", () => {
        // note: the development profile does not define the "site.url" key
        const metadata = getModuleMetadata(getModuleFromPathname("/board"));
        expect(metadata.url).toBeUndefined();
        expect(metadata.image).toBeUndefined();
    });
});

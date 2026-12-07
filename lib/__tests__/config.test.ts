import { expect, describe, it } from "@jest/globals";
import { getConfig } from "../config.ts";

// note: tests use the development profile
describe("getConfig", () => {
    it("should return the value of the given key of the profile", () => {
        const links = getConfig("sidebar.links") || [];
        expect(links.map(link => link.path)).toEqual(["/dashboard", "/library", "/settings"]);
    });
});

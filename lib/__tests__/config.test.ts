import { expect, describe, it } from "@jest/globals";
import { getConfig, DEFAULT_CONFIG } from "../config.ts";

// note: tests use the development profile
describe("getConfig", () => {
    it("should return the value of the given key of the profile", () => {
        expect(getConfig("site.description")).toContain("infinite canvas");
    });

    it("should return the default value if the profile does not change the key", () => {
        expect(getConfig("routing.mode")).toBe(DEFAULT_CONFIG["routing.mode"]);
        expect(getConfig("ui.welcome.features")).toEqual([]);
    });
});

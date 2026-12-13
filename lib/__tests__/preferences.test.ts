import { describe, it, expect } from "@jest/globals";
import { DEFAULT_PREFERENCES, getPreferences } from "../preferences.ts";

describe("getPreferences", () => {
    it("should return the default preferences when the user has no preferences", () => {
        expect(getPreferences()).toEqual(DEFAULT_PREFERENCES);
        expect(getPreferences(null)).toEqual(DEFAULT_PREFERENCES);
    });

    it("should merge the preferences of the user with the default preferences", () => {
        const preferences = getPreferences({ "editor.grid": true, "editor.minimap.side": "right" });
        expect(preferences["editor.grid"]).toBe(true);
        expect(preferences["editor.minimap.side"]).toBe("right");
        expect(preferences["editor.snapToElements"]).toBe(DEFAULT_PREFERENCES["editor.snapToElements"]);
    });

    it("should not change the default preferences", () => {
        getPreferences({ "editor.grid": true });
        expect(DEFAULT_PREFERENCES["editor.grid"]).toBe(false);
    });
});

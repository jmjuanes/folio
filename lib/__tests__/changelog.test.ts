import { readFileSync } from "node:fs";
import { describe, it, expect } from "@jest/globals";
import { parseChangelog, parseInline } from "../changelog.ts";

describe("parseInline", () => {
    it("should return the text without styles", () => {
        expect(parseInline("Hello world")).toEqual([{ type: "text", text: "Hello world" }]);
    });

    it("should parse bold, italic, code and links", () => {
        expect(parseInline("A **bold**, *italic*, `code` and [link](https://folio.josemi.xyz).")).toEqual([
            { type: "text", text: "A " },
            { type: "bold", text: "bold" },
            { type: "text", text: ", " },
            { type: "italic", text: "italic" },
            { type: "text", text: ", " },
            { type: "code", text: "code" },
            { type: "text", text: " and " },
            { type: "link", text: "link", url: "https://folio.josemi.xyz" },
            { type: "text", text: "." },
        ]);
    });
});

describe("parseChangelog", () => {
    const changelog = [
        "# Changelog",
        "",
        "## v0.2.0 (June 24, 2026) - Second release  ",
        "",
        "Intro of the **second** release,",
        "written in two lines.",
        "",
        "### First section",
        "",
        "Text of the first section.",
        "",
        "### Second section",
        "",
        "- First item",
        "- Second item",
        "",
        "Text after the list.",
        "",
        "## v0.1.0 (Jun 1, 2026)",
        "",
        "First release.",
    ].join("\n");

    it("should return the releases with the latest first", () => {
        const releases = parseChangelog(changelog);
        expect(releases.map(release => release.version)).toEqual(["v0.2.0", "v0.1.0"]);
        expect(releases[0].date).toBe("June 24, 2026");
        expect(releases[0].title).toBe("Second release");
        // note: the title is optional
        expect(releases[1].title).toBe("");
    });

    it("should join the lines of a paragraph", () => {
        const releases = parseChangelog(changelog);
        expect(releases[0].blocks).toEqual([{
            type: "paragraph",
            content: [
                { type: "text", text: "Intro of the " },
                { type: "bold", text: "second" },
                { type: "text", text: " release, written in two lines." },
            ],
        }]);
    });

    it("should parse the sections with their paragraphs and lists", () => {
        const sections = parseChangelog(changelog)[0].sections;
        expect(sections.map(section => section.title)).toEqual(["First section", "Second section"]);
        expect(sections[1].blocks).toEqual([
            { type: "list", items: [[{ type: "text", text: "First item" }], [{ type: "text", text: "Second item" }]] },
            { type: "paragraph", content: [{ type: "text", text: "Text after the list." }] },
        ]);
    });

    it("should parse the changelog of folio", () => {
        const text = readFileSync(new URL("../../CHANGELOG.md", import.meta.url), "utf8");
        const releases = parseChangelog(text);
        expect(releases.length).toBeGreaterThan(0);
        releases.forEach(release => {
            expect(release.version).toMatch(/^v\d+\.\d+\.\d+$/);
            expect(release.date).toBeTruthy();
        });
    });
});

import { parseSequence } from "../sequence.ts";
import { getMermaidLines } from "../source.ts";

const parse = (...lines: string[]) => parseSequence(getMermaidLines(["sequenceDiagram", ...lines].join("\n")));

describe("parseSequence", () => {
    it("should parse the participants", () => {
        expect(parse("participant A as Web app", "actor Bob", "A->>C: Hello").participants).toEqual([
            { id: "A", text: "Web app" },
            { id: "Bob", text: "Bob" },
            { id: "C", text: "C" },
        ]);
    });

    it.each([
        ["A->>B: Text", { dashed: false, startArrowhead: "none", endArrowhead: "triangle" }],
        ["A-->>B: Text", { dashed: true, endArrowhead: "triangle" }],
        ["A->B: Text", { dashed: false, endArrowhead: "none" }],
        ["A-->B: Text", { dashed: true, endArrowhead: "none" }],
        ["A-xB: Text", { dashed: false, endArrowhead: "segment" }],
        ["A--)B: Text", { dashed: true, endArrowhead: "arrow" }],
        ["A<<->>B: Text", { dashed: false, startArrowhead: "triangle", endArrowhead: "triangle" }],
        ["A ->>+ B: Text", { dashed: false, endArrowhead: "triangle" }],
        ["A-->>-B: Text", { dashed: true, endArrowhead: "triangle" }],
    ])("should parse the message %s", (code, message) => {
        expect(parse(code).events).toMatchObject([{ type: "message", start: "A", end: "B", text: "Text", ...message }]);
    });

    it("should parse messages with colons, and number them", () => {
        const { events } = parse("autonumber", "A->>B: GET http://test", "B->>A: ok");
        expect(events).toMatchObject([{ text: "1. GET http://test" }, { text: "2. ok" }]);
    });

    it("should parse notes", () => {
        expect(parse("Note over A,B: Text", "note right of A: Other").events).toMatchObject([
            { type: "note", position: "over", participants: ["A", "B"], text: "Text" },
            { type: "note", position: "right of", participants: ["A"], text: "Other" },
        ]);
    });

    it("should parse blocks", () => {
        const { events } = parse("alt is valid", "A->>B: 1", "else", "A->>B: 2", "end", "rect rgb(0, 0, 0)", "end");
        expect(events).toMatchObject([
            { type: "start", text: "alt [is valid]", visible: true },
            { type: "message" },
            { type: "section", text: "else" },
            { type: "message" },
            { type: "end", visible: true },
            { type: "start", visible: false },
            { type: "end", visible: false },
        ]);
    });

    it.each([
        ["hello", `Line 2: "hello" is not valid.`],
        ["end", `Line 2: "end" without a block.`],
        ["loop forever", `"end" is missing in a block.`],
    ])("should throw an error in %s", (code, message) => {
        expect(() => parse(code)).toThrow(message);
    });
});

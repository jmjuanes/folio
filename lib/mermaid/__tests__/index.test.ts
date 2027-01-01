import { convertMermaid, getElementsFromMermaid } from "../index.ts";

// note: structuredClone is used by dagre, and it is not available in jsdom
globalThis.structuredClone = value => JSON.parse(JSON.stringify(value));

const getByType = (elements: any[], type: string) => elements.filter(element => element.type === type);

describe("convertMermaid", () => {
    it("should ignore comments, the frontmatter and the markdown fence", () => {
        const code = ["```mermaid", "---", "title: Test", "---", "%% comment", "flowchart TD", "%% comment", "A --> B", "```"].join("\n");
        expect(convertMermaid(code)).toHaveLength(3);
    });

    it("should throw an error if the diagram is empty or not supported", () => {
        expect(() => convertMermaid(" \n")).toThrow("The diagram is empty.");
        expect(() => convertMermaid("\npie title Pets")).toThrow(`Line 2: "pie" is not supported.`);
    });

    it("should bind the arrows to the nodes and place the nodes by levels", () => {
        const elements = convertMermaid("flowchart TD\nA[First] -->|Text| B[Second]") as any[];
        const [first, second] = getByType(elements, "shape");
        expect(first).toMatchObject({ id: "A", text: "First" });
        expect(second.y1).toBeGreaterThan(first.y2);
        expect(getByType(elements, "arrow")).toMatchObject([{ startElement: "A", endElement: "B", bend: 0 }]);
        expect(getByType(elements, "text")).toMatchObject([{ text: "Text" }]);
    });

    it("should place the nodes inside of their subgraph", () => {
        const elements = convertMermaid("flowchart LR\nsubgraph S\nA --> B\nend\nS --> C\nC --> A") as any[];
        const [subgraph, a, b, c] = ["S", "A", "B", "C"].map(id => elements.find(element => element.id === id));
        [a, b].forEach(node => {
            expect(node.x1 > subgraph.x1 && node.x2 < subgraph.x2 && node.y1 > subgraph.y1 && node.y2 < subgraph.y2).toBe(true);
        });
        expect(c.x1 >= subgraph.x2 || c.x2 <= subgraph.x1 || c.y1 >= subgraph.y2 || c.y2 <= subgraph.y1).toBe(true);
    });

    it("should curve the arrows between the same nodes in different directions", () => {
        const [first, second] = getByType(convertMermaid("flowchart TD\nA --> B\nB --> A"), "arrow");
        expect(first.bend).not.toBe(0);
        // note: the arrows have opposite directions, so the same sign is the other side
        expect(Math.sign(first.bend)).toBe(Math.sign(second.bend));
    });

    it("should not bind the arrows that start and end in the same node, and hide invisible edges", () => {
        const arrows = getByType(convertMermaid("flowchart TD\nA --> A\nA ~~~ B"), "arrow");
        expect(arrows).toMatchObject([{ startElement: null, endElement: null }]);
    });

    it("should place the messages of a sequence from top to bottom", () => {
        const elements = convertMermaid("sequenceDiagram\nA->>B: One\nloop Always\nB->>A: Two\nend\nA->>A: Three") as any[];
        const messages = getByType(elements, "arrow").filter(arrow => arrow.endArrowhead === "triangle");
        expect(messages).toHaveLength(3);
        expect(messages[0].x1).toBeLessThan(messages[0].x2);
        expect(messages[1].x1).toBeGreaterThan(messages[1].x2);
        expect(messages[0].y1 < messages[1].y1 && messages[1].y1 < messages[2].y1).toBe(true);
        // the block contains its messages
        const block = elements.find(element => element.fillStyle === "none");
        expect(block.y1 < messages[1].y1 && block.y2 > messages[1].y1 && block.y2 < messages[2].y1).toBe(true);
    });
});

describe("getElementsFromMermaid", () => {
    it("should return elements of the editor that start in (0, 0)", () => {
        const elements = getElementsFromMermaid("flowchart TD\nA --> B");
        expect(Math.min(...elements.map(element => element.x1))).toBeCloseTo(0);
        expect(Math.min(...elements.map(element => element.y1))).toBeCloseTo(0);
        elements.forEach(element => {
            expect(element).toMatchObject({ selected: false, name: "" });
            expect([element.x1, element.y1, element.x2, element.y2].every(Number.isFinite)).toBe(true);
        });
    });
});

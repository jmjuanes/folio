import { parseFlowchart } from "../flowchart-parser.ts";
import { getMermaidLines } from "../source.ts";

const parse = (...lines: string[]) => parseFlowchart(getMermaidLines(["flowchart TD", ...lines].join("\n")));

describe("parseFlowchart", () => {
    it("should parse the direction of the diagram", () => {
        expect(parseFlowchart(getMermaidLines("graph LR\nA-->B")).direction).toBe("LR");
        expect(parseFlowchart(getMermaidLines("flowchart TD\nA")).direction).toBe("TB");
        expect(parseFlowchart(getMermaidLines("graph\nA")).direction).toBe("TB");
        expect(parseFlowchart(getMermaidLines("graph RL; A-->B; B-->C")).edges).toHaveLength(2);
    });

    it.each([
        ["A[Text]", "rectangle"],
        ["A(Text)", "rectangle"],
        ["A([Text])", "ellipse"],
        ["A((Text))", "ellipse"],
        ["A(((Text)))", "ellipse"],
        ["A[(Text)]", "rectangle"],
        ["A[[Text]]", "rectangle"],
        ["A{Text}", "diamond"],
        ["A{{Text}}", "rectangle"],
        ["A[/Text/]", "rectangle"],
        ["A[/Text\\]", "rectangle"],
        ["A>Text]", "rectangle"],
        [`A@{ shape: diam, label: "Text" }`, "diamond"],
    ])("should parse the node %s", (code, shape) => {
        expect(parse(code).nodes).toMatchObject([{ id: "A", text: "Text", shape }]);
    });

    it("should parse quoted texts with special characters", () => {
        expect(parse(`A["f(x) [1]; #quot;ok#quot;<br/>line"] --> B`).nodes[0].text).toBe(`f(x) [1]; "ok"\nline`);
    });

    it("should use the id as the text, and keep the text when the node is used again", () => {
        const { nodes } = parse("my-node.1-->B[Text]", "B --> my-node.1");
        expect(nodes.map(node => [node.id, node.text])).toEqual([["my-node.1", "my-node.1"], ["B", "Text"]]);
    });

    it.each([
        ["A-->B", { strokeStyle: "solid", startArrowhead: "none", endArrowhead: "arrow", length: 1, thick: false }],
        ["A --- B", { endArrowhead: "none", length: 1 }],
        ["A ----> B", { endArrowhead: "arrow", length: 3 }],
        ["A -.-> B", { strokeStyle: "dashed", endArrowhead: "arrow", length: 1 }],
        ["A -.- B", { strokeStyle: "dashed", endArrowhead: "none" }],
        ["A ==> B", { thick: true, endArrowhead: "arrow" }],
        ["A <--> B", { startArrowhead: "arrow", endArrowhead: "arrow" }],
        ["A --o B", { endArrowhead: "circle" }],
        ["A x--x B", { startArrowhead: "segment", endArrowhead: "segment" }],
        ["A ~~~ B", { strokeStyle: "none" }],
        ["A -->|some text| B", { text: "some text", endArrowhead: "arrow" }],
        ["A -- some text --> B", { text: "some text", endArrowhead: "arrow" }],
        ["A -- some-text --- B", { text: "some-text", endArrowhead: "none" }],
        ["A -. some text .-> B", { text: "some text", strokeStyle: "dashed", endArrowhead: "arrow" }],
        ["A == some text ==> B", { text: "some text", thick: true }],
    ])("should parse the edge %s", (code, edge) => {
        expect(parse(code).edges).toMatchObject([{ start: "A", end: "B", ...edge }]);
    });

    it("should parse chains and lists of nodes", () => {
        const { edges } = parse("A & B --> C --> D & E");
        expect(edges.map(edge => edge.start + edge.end)).toEqual(["AC", "BC", "CD", "CE"]);
    });

    it("should parse subgraphs", () => {
        const { nodes, subgraphs, edges } = parse(
            "subgraph one [First]",
            "direction LR",
            "A --> B",
            "subgraph Second group",
            "C",
            "end",
            "end",
            "one --> D",
        );
        expect(subgraphs).toEqual([
            { id: "one", text: "First", parent: null },
            { id: "Second group", text: "Second group", parent: "one" },
        ]);
        expect(nodes.map(node => [node.id, node.parent])).toEqual([["A", "one"], ["B", "one"], ["C", "Second group"], ["D", null]]);
        expect(edges[1]).toMatchObject({ start: "one", end: "D" });
    });

    it("should convert empty subgraphs to nodes", () => {
        const { nodes, subgraphs } = parse("subgraph one [First]", "end", "one --> A");
        expect(subgraphs).toHaveLength(0);
        expect(nodes.map(node => node.text)).toEqual(["A", "First"]);
    });

    it("should apply the styles", () => {
        const { nodes } = parse(
            "A:::red --> B --> C",
            "classDef red fill:#f00,stroke:#900,stroke-width:2px",
            "class B,C red",
            "style C fill:#0f0,color:#fff,stroke:blue",
        );
        expect(nodes[0].style).toEqual({ fillColor: "#f00", strokeColor: "#900" });
        expect(nodes[1].style).toEqual({ fillColor: "#f00", strokeColor: "#900" });
        expect(nodes[2].style).toEqual({ fillColor: "#0f0", strokeColor: "#900", textColor: "#fff" });
    });

    it.each([
        ["A[Text --> B", `Line 2: "]" is missing in the node "A".`],
        ["A --> ", "Line 2: expected a node at the end."],
        ["A B", `Line 2: expected an arrow but found "B".`],
        ["end", `Line 2: "end" without a subgraph.`],
        ["subgraph one", `"end" is missing in the subgraph "one".`],
    ])("should throw an error in %s", (code, message) => {
        expect(() => parse(code)).toThrow(message);
    });
});

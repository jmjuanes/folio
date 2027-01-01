import { ARROWHEADS, SHAPES, STROKES } from "../../constants.ts";
import { MermaidError, parseMermaidText } from "./source.ts";
import type { MermaidLine } from "./source.ts";

export type FlowchartDirection = "TB" | "BT" | "LR" | "RL";

// colors of a node, defined with "style" or "classDef"
export type FlowchartStyle = {
    fillColor?: string;
    strokeColor?: string;
    textColor?: string;
};

export type FlowchartNode = {
    id: string;
    text: string;
    shape: string;
    // circles have the same width and height
    circle?: boolean;
    // subgraph that contains the node
    parent: string | null;
    style: FlowchartStyle;
};

export type FlowchartSubgraph = {
    id: string;
    text: string;
    parent: string | null;
};

export type FlowchartEdge = {
    start: string;
    end: string;
    text: string;
    // "none" in invisible edges, that are only used to place the nodes
    strokeStyle: string;
    thick: boolean;
    startArrowhead: string;
    endArrowhead: string;
    // number of levels between the nodes
    length: number;
};

export type Flowchart = {
    direction: FlowchartDirection;
    nodes: FlowchartNode[];
    subgraphs: FlowchartSubgraph[];
    edges: FlowchartEdge[];
};

type NodeShape = {
    shape: string;
    circle?: boolean;
};

// delimiters of the text of the nodes. The longest ones are first, as they start with the same characters
// note: shapes that do not exist in folio are converted to the most similar one
const NODE_DELIMITERS: (NodeShape & { open: string; close: string[] })[] = [
    { open: "(((", close: [")))"], shape: SHAPES.ELLIPSE, circle: true },
    { open: "((", close: ["))"], shape: SHAPES.ELLIPSE, circle: true },
    { open: "([", close: ["])"], shape: SHAPES.ELLIPSE },
    { open: "[(", close: [")]"], shape: SHAPES.RECTANGLE },
    { open: "[[", close: ["]]"], shape: SHAPES.RECTANGLE },
    { open: "[/", close: ["/]", "\\]"], shape: SHAPES.RECTANGLE },
    { open: "[\\", close: ["\\]", "/]"], shape: SHAPES.RECTANGLE },
    { open: "{{", close: ["}}"], shape: SHAPES.RECTANGLE },
    { open: "[", close: ["]"], shape: SHAPES.RECTANGLE },
    { open: "(", close: [")"], shape: SHAPES.RECTANGLE },
    { open: "{", close: ["}"], shape: SHAPES.DIAMOND },
    { open: ">", close: ["]"], shape: SHAPES.RECTANGLE },
];

// names of the shapes in the syntax id@{ shape: name }
const NAMED_SHAPES: Record<string, NodeShape> = {
    diam: { shape: SHAPES.DIAMOND },
    diamond: { shape: SHAPES.DIAMOND },
    decision: { shape: SHAPES.DIAMOND },
    question: { shape: SHAPES.DIAMOND },
    circle: { shape: SHAPES.ELLIPSE, circle: true },
    circ: { shape: SHAPES.ELLIPSE, circle: true },
    stadium: { shape: SHAPES.ELLIPSE },
    terminal: { shape: SHAPES.ELLIPSE },
    pill: { shape: SHAPES.ELLIPSE },
    tri: { shape: SHAPES.TRIANGLE },
    triangle: { shape: SHAPES.TRIANGLE },
};

const EDGE_ENDS: Record<string, string> = {
    "": ARROWHEADS.NONE,
    "<": ARROWHEADS.ARROW,
    ">": ARROWHEADS.ARROW,
    "o": ARROWHEADS.CIRCLE,
    "x": ARROWHEADS.SEGMENT,
};

// note: dashes and dots are only part of the id if they are followed by a letter or number, other case
// they are the start of an edge (A-->B)
const NODE_ID = /(?:[\p{L}\p{N}_]|[-.](?=[\p{L}\p{N}_]))+/uy;
const NODE_CLASS = /:::([\w-]+)/y;
const NODE_ATTRIBUTES = /@\{([^}]*)\}/y;
const EDGE = /([<xo]?)(~{3,}|-{2,}|={2,}|-\.+-)([>xo]?)/y;
const EDGE_LABEL = /\s*\|([^|]*)\|/y;
// edges with the text in the middle: A -- text --> B
const EDGE_WITH_TEXT = [
    /([<xo]?)--\s*(.+?)\s*(-{2,})([>xo]?)/y,
    /([<xo]?)==\s*(.+?)\s*(={2,})([>xo]?)/y,
    /([<xo]?)-\.\s*(.+?)\s*(\.+-)([>xo]?)/y,
];

const IGNORED_STATEMENTS = /^(linkStyle|click|direction|accTitle|accDescr)\b/;
const HEX_COLOR = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;

// split the statements of a line: they can be separated with semicolons
// note: semicolons inside of quotes, or at the end of an entity (#35;), are part of the text
const getStatements = (text: string): string[] => {
    return (text.match(/(?:"[^"]*"|[#&]#?\w+;|[^;])+/g) || []).map(statement => statement.trim()).filter(Boolean);
};

// parse the colors of a style: "fill:#fff,stroke:#000"
const parseStyle = (text: string): FlowchartStyle => {
    const values = new Map(text.split(",").map(item => {
        const [key, value = ""] = item.split(":");
        return [key.trim(), value.replace("!important", "").trim()];
    }));
    const getColor = (key: string) => HEX_COLOR.test(values.get(key) || "") ? values.get(key) : undefined;
    const style = { fillColor: getColor("fill"), strokeColor: getColor("stroke"), textColor: getColor("color") };
    return Object.fromEntries(Object.entries(style).filter(([_, value]) => !!value));
};

// number of levels of the edge, from the number of characters of its line: "-->" and "---" are one level
const getEdgeLength = (line: string, hasEnd: boolean): number => {
    const dots = line.match(/\./g)?.length;
    return Math.max(1, dots || line.length - (hasEnd ? 1 : 2));
};

// @description parse the lines of a flowchart (the first line is the type of the diagram)
export const parseFlowchart = (lines: MermaidLine[]): Flowchart => {
    const nodes = new Map<string, FlowchartNode>();
    const subgraphs = new Map<string, FlowchartSubgraph>();
    const edges: FlowchartEdge[] = [];
    const classes = new Map<string, FlowchartStyle>();
    const nodeClasses: [string, string][] = [];
    const nodeStyles: [string, FlowchartStyle][] = [];
    // subgraphs that are open
    const stack: string[] = [];

    // parse a list of nodes and edges: A[Text] --> B & C -- text --> D
    const parseChain = (text: string, line: MermaidLine): void => {
        let position = 0;

        const read = (regex: RegExp): RegExpExecArray | null => {
            regex.lastIndex = position;
            const match = regex.exec(text);
            position = match ? regex.lastIndex : position;
            return match;
        };

        const skipSpaces = (): void => {
            read(/\s*/y);
        };

        const readNodeText = (node: FlowchartNode): void => {
            const delimiter = NODE_DELIMITERS.find(item => text.startsWith(item.open, position));
            if (!delimiter) {
                return;
            }
            const start = position + delimiter.open.length;
            // quoted texts can contain the closing delimiter
            const quoted = /\s*"[^"]*"/y;
            quoted.lastIndex = start;
            const searchFrom = quoted.test(text) ? quoted.lastIndex : start;
            const ends = delimiter.close
                .map(close => ({ close, index: text.indexOf(close, searchFrom) }))
                .filter(item => item.index > -1)
                .sort((a, b) => a.index - b.index);
            if (ends.length === 0) {
                throw new MermaidError(`"${delimiter.close[0]}" is missing in the node "${node.id}".`, line);
            }
            Object.assign(node, {
                text: parseMermaidText(text.slice(start, ends[0].index)),
                shape: delimiter.shape,
                circle: delimiter.circle,
            });
            position = ends[0].index + ends[0].close.length;
        };

        const readNode = (): string => {
            skipSpaces();
            const id = read(NODE_ID)?.[0];
            if (!id) {
                const found = text.slice(position, position + 20);
                throw new MermaidError(found ? `expected a node but found "${found}".` : "expected a node at the end.", line);
            }
            const node = nodes.get(id) || { id, text: id, shape: SHAPES.RECTANGLE, parent: null, style: {} };
            node.parent = node.parent ?? (stack[stack.length - 1] || null);
            nodes.set(id, node);
            const attributes = read(NODE_ATTRIBUTES)?.[1];
            if (attributes) {
                const shape = attributes.match(/shape:\s*([\w-]+)/)?.[1] || "";
                const label = attributes.match(/label:\s*("[^"]*"|[^,]*)/)?.[1];
                Object.assign(node, NAMED_SHAPES[shape], label ? { text: parseMermaidText(label) } : {});
            }
            readNodeText(node);
            const className = read(NODE_CLASS)?.[1];
            if (className) {
                nodeClasses.push([id, className]);
            }
            skipSpaces();
            return id;
        };

        const readNodes = (): string[] => {
            const ids = [readNode()];
            while (text[position] === "&") {
                position = position + 1;
                ids.push(readNode());
            }
            return ids;
        };

        const readEdge = (): Omit<FlowchartEdge, "start" | "end"> => {
            const start = position;
            let [match, label] = [read(EDGE), ""];
            let [startEnd, edgeLine, endEnd] = match ? match.slice(1) : ["", "", ""];
            // "--" and "==" are the start of an edge with text
            if (!match || (edgeLine.length === 2 && !endEnd)) {
                position = start;
                match = EDGE_WITH_TEXT.reduce<RegExpExecArray | null>((result, regex) => result || read(regex), null);
                if (!match) {
                    throw new MermaidError(`expected an arrow but found "${text.slice(position, position + 20)}".`, line);
                }
                [startEnd, label, edgeLine, endEnd] = match.slice(1);
            }
            else {
                label = read(EDGE_LABEL)?.[1] || "";
            }
            const strokeStyle = edgeLine.includes(".") ? STROKES.DASHED : STROKES.SOLID;
            return {
                text: parseMermaidText(label),
                strokeStyle: edgeLine.startsWith("~") ? STROKES.NONE : strokeStyle,
                thick: edgeLine.startsWith("="),
                startArrowhead: EDGE_ENDS[startEnd],
                endArrowhead: EDGE_ENDS[endEnd],
                length: getEdgeLength(edgeLine, !!endEnd),
            };
        };

        let startNodes = readNodes();
        while (position < text.length) {
            const edge = readEdge();
            const endNodes = readNodes();
            startNodes.forEach(start => {
                endNodes.forEach(end => edges.push({ ...edge, start, end }));
            });
            startNodes = endNodes;
        }
    };

    const parseSubgraph = (text: string): void => {
        const [, id, title] = text.match(/^([^\s[]+)\s*\[(.*)\]$/) || [null, parseMermaidText(text), text];
        const subgraphId = id || `subgraph-${subgraphs.size + 1}`;
        subgraphs.set(subgraphId, {
            id: subgraphId,
            text: parseMermaidText(title),
            parent: stack[stack.length - 1] || null,
        });
        stack.push(subgraphId);
    };

    const parseStatement = (text: string, line: MermaidLine): void => {
        const [, keyword, content = ""] = text.match(/^(\S+)\s*(.*)$/) || [];
        if (keyword === "subgraph") {
            return parseSubgraph(content);
        }
        if (text === "end") {
            if (stack.length === 0) {
                throw new MermaidError(`"end" without a subgraph.`, line);
            }
            stack.pop();
            return;
        }
        if (keyword === "classDef" || keyword === "class" || keyword === "style") {
            const [, names, value] = content.match(/^(\S+(?:\s*,\s*[^\s,]+)*)\s+(.+)$/) || [];
            (names || "").split(",").map(name => name.trim()).filter(Boolean).forEach(name => {
                if (keyword === "classDef") {
                    classes.set(name, parseStyle(value));
                }
                else if (keyword === "class") {
                    nodeClasses.push([name, value.trim()]);
                }
                else {
                    nodeStyles.push([name, parseStyle(value)]);
                }
            });
            return;
        }
        if (!IGNORED_STATEMENTS.test(text)) {
            parseChain(text, line);
        }
    };

    // the first statement is the type of the diagram and the direction
    lines.forEach((line, lineIndex) => {
        getStatements(line.text).forEach((statement, index) => {
            if (lineIndex > 0 || index > 0) {
                parseStatement(statement, line);
            }
        });
    });
    if (stack.length > 0) {
        throw new MermaidError(`"end" is missing in the subgraph "${subgraphs.get(stack[stack.length - 1])?.text}".`);
    }

    // apply the styles: the default class, the classes of each node, and the style of each node
    nodes.forEach(node => Object.assign(node.style, classes.get("default")));
    nodeClasses.forEach(([id, name]) => Object.assign(nodes.get(id)?.style || {}, classes.get(name)));
    nodeStyles.forEach(([id, style]) => Object.assign(nodes.get(id)?.style || {}, style));

    // subgraphs can be used in the edges like nodes, and subgraphs without content are displayed as nodes
    subgraphs.forEach(subgraph => nodes.delete(subgraph.id));
    const getChildren = (id: string) => [...nodes.values(), ...subgraphs.values()].filter(item => item.parent === id);
    Array.from(subgraphs.values()).reverse().forEach(subgraph => {
        if (getChildren(subgraph.id).length === 0) {
            subgraphs.delete(subgraph.id);
            nodes.set(subgraph.id, { ...subgraph, shape: SHAPES.RECTANGLE, style: {} });
        }
    });

    const direction = lines[0].text.match(/^\S+\s+(TB|TD|BT|LR|RL)\b/)?.[1] || "TB";
    return {
        direction: (direction === "TD" ? "TB" : direction) as FlowchartDirection,
        nodes: Array.from(nodes.values()),
        subgraphs: Array.from(subgraphs.values()),
        edges: edges,
    };
};

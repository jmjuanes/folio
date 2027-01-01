import { Graph, layout } from "@dagrejs/dagre";
import { DEFAULTS, ELEMENTS, FILL_STYLES, SHAPES, STROKES, STROKE_WIDTHS } from "../../constants.ts";
import { getArrowBend, getArrowControlPoint, getBoundArrowPosition } from "../arrows.ts";
import { isPointInBox } from "../box.ts";
import { pickColor } from "../utils/colors.ts";
import { getPointInQuadraticCurve, measureText } from "../utils/math.ts";
import { parseFlowchart } from "./flowchart-parser.ts";
import type { ArrowElement, Element, ShapeElement, TextElement } from "../document.ts";
import type { Point } from "../utils/math.ts";
import type { Flowchart, FlowchartEdge, FlowchartNode } from "./flowchart-parser.ts";
import type { MermaidLine } from "./source.ts";

const NODE_SEPARATION = 60;
const LEVEL_SEPARATION = 80;
const NODE_PADDING = 20;
const NODE_MIN_WIDTH = 100;
const NODE_MIN_HEIGHT = 60;
const NODE_TEXT_MAX_WIDTH = 260;
const SUBGRAPH_PADDING = 24;
const LABEL_SIZE = 18;
const LABEL_MAX_WIDTH = 200;
const LABEL_GAP = 6;
const LOOP_SIZE = 40;

type Box = {
    x1: number;
    y1: number;
    x2: number;
    y2: number;
};

const getCenter = (box: Box): Point => [(box.x1 + box.x2) / 2, (box.y1 + box.y2) / 2];

const measureLabel = (text: string): [number, number] => {
    return (text ? measureText(text, LABEL_SIZE, DEFAULTS.TEXT_FONT, `${LABEL_MAX_WIDTH}px`) : [0, 0]) as [number, number];
};

// scale of the size of the text to get the size of the shape, as the text has to fit inside of it
const TEXT_SCALES: Record<string, [number, number]> = {
    [SHAPES.RECTANGLE]: [1, 1],
    [SHAPES.ELLIPSE]: [Math.SQRT2, Math.SQRT2],
    [SHAPES.DIAMOND]: [1.5, 3],
    [SHAPES.TRIANGLE]: [2, 2],
};

const measureNodeText = (text: string, maxWidth: number): number[] => {
    return measureText(text || " ", DEFAULTS.TEXT_SIZE, DEFAULTS.TEXT_FONT, `${maxWidth}px`);
};

// split the text in lines that fit inside of the shape
// note: elements wrap their text using the full width of their box, that is only valid for rectangles
const getNodeText = (node: FlowchartNode): string => {
    if (node.shape === SHAPES.RECTANGLE) {
        return node.text;
    }
    const isOneLine = (text: string) => measureText(text, DEFAULTS.TEXT_SIZE, DEFAULTS.TEXT_FONT, "auto", false)[0] <= NODE_TEXT_MAX_WIDTH;
    return node.text.split("\n").flatMap(line => {
        return line.split(" ").reduce<string[]>((lines, word) => {
            const last = lines[lines.length - 1];
            return last && isOneLine(`${last} ${word}`) ? [...lines.slice(0, -1), `${last} ${word}`] : [...lines, word];
        }, []);
    }).join("\n");
};

const getNodeSize = (node: FlowchartNode): [number, number] => {
    const [textWidth, maxTextHeight] = measureNodeText(getNodeText(node), NODE_TEXT_MAX_WIDTH);
    const [scaleX, scaleY] = TEXT_SCALES[node.shape];
    const padding = node.shape === SHAPES.RECTANGLE ? NODE_PADDING : NODE_PADDING / 2;
    const width = Math.max(NODE_MIN_WIDTH, Math.ceil(textWidth * scaleX) + 2 * padding);
    // rectangles are wider than the text, so the text can have fewer lines
    const textHeight = node.shape === SHAPES.RECTANGLE ? measureNodeText(node.text, width)[1] : maxTextHeight;
    const height = Math.max(NODE_MIN_HEIGHT, Math.ceil(textHeight * scaleY) + 2 * padding);
    return node.circle ? [Math.max(width, height), Math.max(width, height)] : [width, height];
};

// check if the segment crosses the box (Liang-Barsky algorithm)
const isSegmentInBox = (start: Point, end: Point, box: Box): boolean => {
    const [dx, dy] = [end[0] - start[0], end[1] - start[1]];
    let [min, max] = [0, 1];
    return [[-dx, start[0] - box.x1], [dx, box.x2 - start[0]], [-dy, start[1] - box.y1], [dy, box.y2 - start[1]]].every(([p, q]) => {
        if (p === 0) {
            return q >= 0;
        }
        if (p < 0) {
            min = Math.max(min, q / p);
        }
        else {
            max = Math.min(max, q / p);
        }
        return min <= max;
    });
};

// calculate the position of the nodes and the route of the edges
const getLayout = (flowchart: Flowchart) => {
    const parents = new Map([...flowchart.nodes, ...flowchart.subgraphs].map(item => [item.id, item.parent]));
    const subgraphIds = new Set(flowchart.subgraphs.map(subgraph => subgraph.id));
    const isInside = (id: string, subgraphId: string): boolean => {
        const parent = parents.get(id);
        return !!parent && (parent === subgraphId || isInside(parent, subgraphId));
    };
    // the layout does not support edges connected to subgraphs: they are connected to its first node
    const getLayoutNode = (id: string): string => {
        return subgraphIds.has(id) ? flowchart.nodes.find(node => isInside(node.id, id))?.id || id : id;
    };
    const graph = new Graph({ multigraph: true, compound: true });
    graph.setGraph({ rankdir: flowchart.direction, nodesep: NODE_SEPARATION, ranksep: LEVEL_SEPARATION });
    flowchart.subgraphs.forEach(subgraph => graph.setNode(subgraph.id, {}));
    flowchart.nodes.forEach(node => {
        const [width, height] = getNodeSize(node);
        graph.setNode(node.id, { width, height });
    });
    parents.forEach((parent, id) => {
        if (parent) {
            graph.setParent(id, parent);
        }
    });
    flowchart.edges.forEach((edge, index) => {
        const [start, end] = [getLayoutNode(edge.start), getLayoutNode(edge.end)];
        if (start !== end) {
            // note: labels are placed at one side of the arrow, so we need the space of the label in both sides
            const [width, height] = measureLabel(edge.text);
            const horizontal = flowchart.direction === "LR" || flowchart.direction === "RL";
            graph.setEdge(start, end, {
                width: horizontal ? width : 2 * width,
                height: horizontal ? 2 * height : height,
                labelpos: "c",
                minlen: edge.length,
            }, String(index));
        }
    });
    layout(graph);
    // get the boxes of the nodes and the subgraphs, that contain their nodes and the title
    const boxes = new Map<string, Box>();
    flowchart.nodes.forEach(node => {
        const { x, y, width, height } = graph.node(node.id) as any;
        boxes.set(node.id, { x1: x - width / 2, y1: y - height / 2, x2: x + width / 2, y2: y + height / 2 });
    });
    const getSubgraphBox = (id: string): Box => {
        const children = Array.from(parents.keys()).filter(child => parents.get(child) === id).map(child => {
            return boxes.get(child) || getSubgraphBox(child);
        });
        const title = flowchart.subgraphs.find(subgraph => subgraph.id === id)?.text || "";
        const [titleWidth, titleHeight] = measureLabel(title);
        const [x1, x2] = [Math.min(...children.map(box => box.x1)), Math.max(...children.map(box => box.x2))];
        const padding = Math.max(SUBGRAPH_PADDING, (titleWidth + SUBGRAPH_PADDING - (x2 - x1)) / 2);
        const box = {
            x1: x1 - padding,
            y1: Math.min(...children.map(box => box.y1)) - 2 * LABEL_GAP - titleHeight,
            x2: x2 + padding,
            y2: Math.max(...children.map(box => box.y2)) + SUBGRAPH_PADDING,
        };
        boxes.set(id, box);
        return box;
    };
    flowchart.subgraphs.filter(subgraph => !boxes.has(subgraph.id)).forEach(subgraph => getSubgraphBox(subgraph.id));
    const getRoute = (index: number): Point[] => {
        const edge = flowchart.edges[index];
        const route = graph.edge(getLayoutNode(edge.start), getLayoutNode(edge.end), String(index)) as any;
        return (route?.points || []).map((point: any) => [point.x, point.y]);
    };
    return { boxes, getRoute };
};

// arrow from a node to itself, in the right side of the node
const createLoop = (box: Box): Partial<ArrowElement> & Box => {
    const height = box.y2 - box.y1;
    return { x1: box.x2, y1: box.y1 + height * 0.35, x2: box.x2, y2: box.y1 + height * 0.65, bend: (-1) * LOOP_SIZE };
};

// get a point of the arrow, where t is a value between 0 (start) and 1 (end)
const getArrowPoint = (arrow: ArrowElement, t: number): Point => {
    const [start, end]: Point[] = [[arrow.x1, arrow.y1], [arrow.x2, arrow.y2]];
    return getPointInQuadraticCurve(start, getArrowControlPoint(start, end, arrow.bend), end, t);
};

// get the arrow as a list of segments, to check if it crosses other elements
const getArrowSegments = (arrow: ArrowElement): [Point, Point][] => {
    const steps = arrow.bend ? [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875] : [0];
    return steps.map(t => [getArrowPoint(arrow, t), getArrowPoint(arrow, t + 1 / steps.length)]);
};

const isBoxOverlapping = (a: Box, b: Box): boolean => {
    return a.x1 < b.x2 && b.x1 < a.x2 && a.y1 < b.y2 && b.y1 < a.y2;
};

// possible positions of a label: at both sides of the arrow, near its middle
// the outer side is the first one, so the labels of the arrows that start in the same node are separated
const getLabelBoxes = (text: string, arrow: ArrowElement): Box[] => {
    const [width, height] = measureLabel(text);
    const [dx, dy] = [arrow.x2 - arrow.x1, arrow.y2 - arrow.y1];
    const length = Math.hypot(dx, dy) || 1;
    const normal: Point = [(-1) * dy / length, dx / length];
    const isVertical = Math.abs(dy) >= Math.abs(dx);
    const isInnerSide = isVertical ? (normal[0] < 0) !== (dx < -1) : (normal[1] > 0) !== (dy > 1);
    const side = (arrow.bend ? arrow.bend < 0 : isInnerSide) ? -1 : 1;
    const distance = Math.abs(normal[0]) * width / 2 + Math.abs(normal[1]) * height / 2 + LABEL_GAP;
    return [0.5, 0.35, 0.65].flatMap(t => [side, -side].map(sign => {
        const [x, y] = getArrowPoint(arrow, t);
        const [cx, cy] = [x + sign * normal[0] * distance, y + sign * normal[1] * distance];
        return { x1: cx - width / 2, y1: cy - height / 2, x2: cx + width / 2, y2: cy + height / 2 };
    }));
};

// place the labels next to their arrows, in the position that overlaps less elements
const createLabels = (edges: FlowchartEdge[], arrows: ArrowElement[], nodes: Box[]): TextElement[] => {
    const segments = arrows.filter(arrow => arrow.strokeStyle !== STROKES.NONE).flatMap(getArrowSegments);
    const boxes = [...nodes];
    return edges.flatMap((edge, index) => {
        if (!edge.text) {
            return [];
        }
        const candidates = getLabelBoxes(edge.text, arrows[index]).map(box => ({
            box: box,
            overlaps: boxes.filter(other => isBoxOverlapping(box, other)).length + segments.filter(([start, end]) => isSegmentInBox(start, end, box)).length,
        }));
        const { box } = candidates.reduce((best, candidate) => candidate.overlaps < best.overlaps ? candidate : best);
        boxes.push(box);
        return [{
            type: ELEMENTS.TEXT as "text",
            x1: box.x1,
            y1: box.y1,
            text: edge.text,
            textSize: LABEL_SIZE,
            // long labels are wrapped
            ...(box.x2 - box.x1 >= LABEL_MAX_WIDTH ? { x2: box.x2 } : {}),
        }];
    });
};

// @description convert a flowchart to elements of a folio document
export const convertFlowchart = (lines: MermaidLine[]): Element[] => {
    const flowchart = parseFlowchart(lines);
    const { boxes, getRoute } = getLayout(flowchart);
    const getPairKey = (edge: FlowchartEdge) => [edge.start, edge.end].sort().join(" ");

    const subgraphs = flowchart.subgraphs.map((subgraph): ShapeElement => ({
        type: ELEMENTS.SHAPE as "shape",
        id: subgraph.id,
        ...boxes.get(subgraph.id) as Box,
        fillColor: pickColor("gray", 0),
        fillStyle: FILL_STYLES.TRANSPARENT as "transparent",
        strokeColor: pickColor("gray", 1),
        strokeWidth: STROKE_WIDTHS.SMALL,
    }));

    const nodes = flowchart.nodes.map((node): ShapeElement => ({
        type: ELEMENTS.SHAPE as "shape",
        id: node.id,
        ...boxes.get(node.id) as Box,
        shape: node.shape as ShapeElement["shape"],
        text: getNodeText(node),
        strokeWidth: STROKE_WIDTHS.SMALL,
        ...node.style,
    }));

    const createArrow = (edge: FlowchartEdge, bend: number): ArrowElement => {
        const arrow = {
            type: ELEMENTS.ARROW as "arrow",
            x1: 0,
            y1: 0,
            x2: 0,
            y2: 0,
            bend: bend,
            startElement: edge.start,
            endElement: edge.end,
            startArrowhead: edge.startArrowhead as ArrowElement["startArrowhead"],
            endArrowhead: edge.endArrowhead as ArrowElement["endArrowhead"],
            strokeStyle: edge.strokeStyle as ArrowElement["strokeStyle"],
            strokeWidth: edge.thick ? STROKE_WIDTHS.MEDIUM : STROKE_WIDTHS.SMALL,
        };
        // note: both ends of an arrow can not be bound to the same element
        if (edge.start === edge.end) {
            return { ...arrow, ...createLoop(boxes.get(edge.start) as Box), startElement: null, endElement: null };
        }
        const [start, end] = [edge.start, edge.end].map(id => [...nodes, ...subgraphs].find(element => element.id === id));
        return { ...arrow, ...getBoundArrowPosition(arrow, start, end) };
    };

    // arrows are straight, except if they cross a node or if there are more arrows between the same nodes
    const arrows = flowchart.edges.map((edge, index): ArrowElement => {
        const arrow = createArrow(edge, 0);
        if (edge.start === edge.end) {
            return arrow;
        }
        const [start, end] = [getCenter(boxes.get(edge.start) as Box), getCenter(boxes.get(edge.end) as Box)];
        // note: the nodes of a subgraph connected to the arrow are not crossed, as the arrow ends in its outline
        const otherNodes = flowchart.nodes.map(node => boxes.get(node.id) as Box).filter(box => {
            return ![edge.start, edge.end].some(id => isPointInBox(boxes.get(id) as Box, getCenter(box)));
        });
        const countCrossedNodes = (arrow: ArrowElement): number => {
            const segments = getArrowSegments(arrow);
            return otherNodes.filter(box => segments.some(segment => isSegmentInBox(segment[0], segment[1], box))).length;
        };
        const isRepeated = flowchart.edges.some(other => other !== edge && getPairKey(other) === getPairKey(edge));
        if (!isRepeated && countCrossedNodes(arrow) === 0) {
            return arrow;
        }
        // use the most distant point of the route, and increase the curve if it is not enough
        const bend = getRoute(index).map(point => getArrowBend(start, end, point)).reduce((result, value) => {
            return Math.abs(value) > Math.abs(result) ? value : result;
        }, 0);
        return [1, 1.25, 1.5, 1.75, 2].map(scale => createArrow(edge, bend * scale)).reduce((best, candidate) => {
            return countCrossedNodes(candidate) < countCrossedNodes(best) ? candidate : best;
        });
    });

    // note: the title is not the text of the shape, as it would be displayed without padding
    const titles = flowchart.subgraphs.filter(subgraph => subgraph.text).map((subgraph): TextElement => ({
        type: ELEMENTS.TEXT as "text",
        x1: (boxes.get(subgraph.id) as Box).x1 + LABEL_GAP * 2,
        y1: (boxes.get(subgraph.id) as Box).y1 + LABEL_GAP,
        text: subgraph.text,
        textSize: LABEL_SIZE,
    }));

    return [
        ...subgraphs,
        // invisible edges are only used to place the nodes
        ...arrows.filter(arrow => arrow.strokeStyle !== STROKES.NONE),
        ...nodes,
        ...titles,
        ...createLabels(flowchart.edges, arrows, nodes as Box[]),
    ];
};

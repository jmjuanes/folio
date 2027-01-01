import { normalizeDocument } from "../document.ts";
import { getElementsBoundingRectangle } from "../elements.ts";
import { convertFlowchart } from "./flowchart.ts";
import { convertSequence } from "./sequence.ts";
import { getMermaidLines, MermaidError } from "./source.ts";
import type { Element } from "../document.ts";
import type { EditorElement } from "../elements.ts";

export { MermaidError };

// @description convert the code of a mermaid diagram to elements of a folio document
// it throws a MermaidError if the code is not valid or if the type of the diagram is not supported
export const convertMermaid = (code: string): Element[] => {
    const lines = getMermaidLines(code);
    if (lines.length === 0) {
        throw new MermaidError("The diagram is empty.");
    }
    const type = lines[0].text.match(/^[\w-]+/)?.[0] || "";
    if (type === "flowchart" || type === "graph" || type === "flowchart-elk") {
        return convertFlowchart(lines);
    }
    if (type === "sequenceDiagram") {
        return convertSequence(lines);
    }
    throw new MermaidError(`"${type || lines[0].text}" is not supported. Use a flowchart or a sequenceDiagram.`, lines[0]);
};

// @description get the elements of a mermaid diagram, ready to be imported in the editor
// note: the diagram starts in (0, 0), as the editor places the imported elements in the center of the screen
export const getElementsFromMermaid = (code: string): EditorElement[] => {
    const elements: EditorElement[] = normalizeDocument({ elements: convertMermaid(code) }).elements;
    if (elements.length === 0) {
        throw new MermaidError("The diagram is empty.");
    }
    const [[x, y]] = getElementsBoundingRectangle(elements);
    return elements.map(element => ({
        ...element,
        // the editor assigns the default name to the imported elements without name
        name: "",
        x1: element.x1 - x,
        y1: element.y1 - y,
        x2: element.x2 - x,
        y2: element.y2 - y,
    }));
};

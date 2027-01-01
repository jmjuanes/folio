import { ARROWHEADS, DEFAULTS, ELEMENTS, FILL_STYLES, STROKES, STROKE_WIDTHS } from "../../constants.ts";
import { STICKYNOTE_COLORS, pickColor } from "../utils/colors.ts";
import { measureText } from "../utils/math.ts";
import { MermaidError, parseMermaidText } from "./source.ts";
import type { ArrowElement, Element, ShapeElement, TextElement } from "../document.ts";
import type { MermaidLine } from "./source.ts";

const PARTICIPANT_MIN_WIDTH = 140;
const PARTICIPANT_PADDING = 20;
const PARTICIPANT_SEPARATION = 60;
const LABEL_SIZE = 18;
const LABEL_GAP = 6;
const ROW_SEPARATION = 28;
const LOOP_WIDTH = 40;
const LOOP_HEIGHT = 40;
const NOTE_MAX_WIDTH = 220;
const NOTE_PADDING = 12;
const BLOCK_PADDING = 24;
const TITLE_PADDING = 8;

type Participant = {
    id: string;
    text: string;
};

type Message = {
    type: "message";
    start: string;
    end: string;
    text: string;
    dashed: boolean;
    startArrowhead: ArrowElement["startArrowhead"];
    endArrowhead: ArrowElement["endArrowhead"];
};

type Note = {
    type: "note";
    position: "left of" | "right of" | "over";
    participants: string[];
    text: string;
};

// start, section or end of a block (loop, alt...)
// note: blocks that only change the background (rect, box) are not visible
type BlockEvent = {
    type: "start" | "section" | "end";
    text: string;
    visible: boolean;
};

type SequenceEvent = Message | Note | BlockEvent;

type Sequence = {
    participants: Participant[];
    events: SequenceEvent[];
};

const PARTICIPANT = /^(?:create\s+)?(?:participant|actor)\s+(.+?)(?:\s+as\s+(.+))?$/i;
const MESSAGE = /^([^:]+?)\s*(<<-->>|<<->>|-->>|->>|--x|-x|--\)|-\)|-->|->)\s*[+-]?\s*([^:]+?)\s*(?::\s*(.*))?$/;
const NOTE = /^note\s+(left of|right of|over)\s+([^:]+?)\s*:\s*(.*)$/i;
const BLOCK_START = /^(loop|alt|opt|par|critical|break|rect|box)\b\s*(.*)$/i;
const BLOCK_SECTION = /^(else|and|option)\b\s*(.*)$/i;
const IGNORED_STATEMENTS = /^(activate|deactivate|destroy|title|accTitle|accDescr|links?|properties|details)\b/i;

const measureLabel = (text: string, maxWidth: number = 400): [number, number] => {
    return (text ? measureText(text, LABEL_SIZE, DEFAULTS.TEXT_FONT, `${maxWidth}px`) : [0, 0]) as [number, number];
};

const getEndArrowhead = (arrow: string): ArrowElement["endArrowhead"] => {
    if (arrow.endsWith(">>")) {
        return ARROWHEADS.TRIANGLE as "triangle";
    }
    if (arrow.endsWith("x")) {
        return ARROWHEADS.SEGMENT as "segment";
    }
    return (arrow.endsWith(")") ? ARROWHEADS.ARROW : ARROWHEADS.NONE) as "arrow" | "none";
};

// @description parse the lines of a sequence diagram (the first line is the type of the diagram)
export const parseSequence = (lines: MermaidLine[]): Sequence => {
    const participants = new Map<string, Participant>();
    const events: SequenceEvent[] = [];
    // visibility of the blocks that are open
    const stack: boolean[] = [];
    let messagesCount = 0;
    let autonumber = false;

    const addParticipant = (id: string, text?: string): string => {
        if (!participants.has(id) || text) {
            participants.set(id, { id, text: parseMermaidText(text || id) });
        }
        return id;
    };

    lines.slice(1).forEach(line => {
        const text = line.text.replace(/;$/, "");
        let match: RegExpMatchArray | null = null;
        if (text === "end") {
            if (stack.length === 0) {
                throw new MermaidError(`"end" without a block.`, line);
            }
            events.push({ type: "end", text: "", visible: !!stack.pop() });
        }
        else if (/^autonumber\b/.test(text)) {
            autonumber = !text.endsWith("off");
        }
        else if (match = text.match(PARTICIPANT)) {
            addParticipant(match[1].replace(/@\{.*\}$/, "").trim(), match[2]);
        }
        else if (match = text.match(NOTE)) {
            events.push({
                type: "note",
                position: match[1].toLowerCase() as Note["position"],
                participants: match[2].split(",").map(id => addParticipant(id.trim())),
                text: parseMermaidText(match[3]),
            });
        }
        else if (IGNORED_STATEMENTS.test(text)) {
            return;
        }
        else if (match = text.match(MESSAGE)) {
            const [, start, arrow, end, label = ""] = match;
            messagesCount = messagesCount + 1;
            events.push({
                type: "message",
                start: addParticipant(start),
                end: addParticipant(end),
                text: (autonumber ? `${messagesCount}. ` : "") + parseMermaidText(label),
                dashed: arrow.includes("--"),
                startArrowhead: (arrow.startsWith("<<") ? ARROWHEADS.TRIANGLE : ARROWHEADS.NONE) as Message["startArrowhead"],
                endArrowhead: getEndArrowhead(arrow),
            });
        }
        else if (match = text.match(BLOCK_START)) {
            const keyword = match[1].toLowerCase();
            const visible = keyword !== "rect" && keyword !== "box";
            stack.push(visible);
            events.push({
                type: "start",
                text: match[2] ? `${keyword} [${parseMermaidText(match[2])}]` : keyword,
                visible: visible,
            });
        }
        else if (match = text.match(BLOCK_SECTION)) {
            if (stack.length === 0) {
                throw new MermaidError(`"${match[1]}" without a block.`, line);
            }
            events.push({ type: "section", text: match[2] ? `[${parseMermaidText(match[2])}]` : match[1], visible: true });
        }
        else {
            throw new MermaidError(`"${text.slice(0, 40)}" is not valid.`, line);
        }
    });
    if (stack.length > 0) {
        throw new MermaidError(`"end" is missing in a block.`);
    }
    return { participants: Array.from(participants.values()), events };
};

// block that is open: its size is known when all its events have been placed
type OpenBlock = {
    y: number;
    x1: number;
    x2: number;
    title: string;
    sections: { y: number; text: string }[];
};

// @description convert a sequence diagram to elements of a folio document
export const convertSequence = (lines: MermaidLine[]): Element[] => {
    const { participants, events } = parseSequence(lines);
    const indexes = new Map(participants.map((participant, index) => [participant.id, index]));
    const getIndex = (id: string): number => indexes.get(id) as number;

    // 1. size of the participants
    const sizes = participants.map(participant => {
        const [width, height] = measureText(participant.text, DEFAULTS.TEXT_SIZE, DEFAULTS.TEXT_FONT, "300px");
        return [Math.max(PARTICIPANT_MIN_WIDTH, width + 2 * PARTICIPANT_PADDING), height + 2 * PARTICIPANT_PADDING];
    });
    const headerHeight = Math.max(0, ...sizes.map(size => size[1]));
    const getNoteSize = (note: Note): [number, number] => {
        const [width, height] = measureLabel(note.text, NOTE_MAX_WIDTH);
        return [width + 2 * NOTE_PADDING, height + 2 * NOTE_PADDING];
    };

    // 2. horizontal position of the participants: they are separated to have enough space for the texts between them
    const distances = events.flatMap((event): [number, number, number][] => {
        if (event.type === "message") {
            const [start, end] = [getIndex(event.start), getIndex(event.end)].sort((a, b) => a - b);
            const width = measureLabel(event.text)[0];
            return [start === end ? [start, start + 1, LOOP_WIDTH + width + 40] : [start, end, width + 40]];
        }
        if (event.type === "note" && event.position !== "over") {
            const index = getIndex(event.participants[0]);
            const start = event.position === "left of" ? index - 1 : index;
            return [[start, start + 1, getNoteSize(event)[0] + 40]];
        }
        return [];
    });
    const positions: number[] = [];
    participants.forEach((_, index) => {
        const previous = index > 0 ? positions[index - 1] + sizes[index - 1][0] / 2 + sizes[index][0] / 2 + PARTICIPANT_SEPARATION : 0;
        const minimum = distances.filter(([start, end]) => start > -1 && end === index).map(([start, _, distance]) => positions[start] + distance);
        positions.push(Math.max(previous, ...minimum));
    });
    const getPosition = (id: string): number => positions[getIndex(id)];

    // 3. place the events from top to bottom
    const blocks: ShapeElement[] = [];
    const blockLines: ArrowElement[] = [];
    const arrows: ArrowElement[] = [];
    const notes: ShapeElement[] = [];
    const labels: TextElement[] = [];
    const titles: ShapeElement[] = [];
    const stack: OpenBlock[] = [];
    let y = headerHeight + ROW_SEPARATION;

    const addLabel = (text: string, x: number, top: number): void => {
        if (text) {
            const [width, height] = measureLabel(text);
            labels.push({
                type: ELEMENTS.TEXT as "text",
                x1: x,
                y1: top,
                text: text,
                textSize: LABEL_SIZE,
                textAlign: "left",
                // long labels are wrapped
                ...(width >= 400 ? { x2: x + width, y2: top + height } : {}),
            });
        }
    };
    // titles of the blocks have a background, as they are placed over the lines of the participants
    const addTitle = (text: string, x: number, top: number): void => {
        const [width, height] = measureLabel(text);
        titles.push({
            type: ELEMENTS.SHAPE as "shape",
            x1: x,
            y1: top,
            x2: x + width + TITLE_PADDING * 2,
            y2: top + height + TITLE_PADDING,
            text: text,
            textSize: LABEL_SIZE,
            strokeColor: pickColor("gray", 2),
            strokeWidth: STROKE_WIDTHS.SMALL,
        });
    };
    // include the event in the blocks that are open
    const growBlocks = (x1: number, x2: number): void => {
        stack.forEach(block => {
            block.x1 = Math.min(block.x1, x1);
            block.x2 = Math.max(block.x2, x2);
        });
    };

    const placeMessage = (message: Message): void => {
        const [x1, x2] = [getPosition(message.start), getPosition(message.end)];
        const [width, height] = measureLabel(message.text);
        const isLoop = message.start === message.end;
        const arrow = {
            type: ELEMENTS.ARROW as "arrow",
            startArrowhead: message.startArrowhead,
            endArrowhead: message.endArrowhead,
            strokeStyle: (message.dashed ? STROKES.DASHED : STROKES.SOLID) as ArrowElement["strokeStyle"],
            strokeWidth: STROKE_WIDTHS.SMALL,
        };
        if (isLoop) {
            const rowHeight = Math.max(LOOP_HEIGHT, height);
            arrows.push({ ...arrow, x1, y1: y, x2, y2: y + LOOP_HEIGHT, bend: (-1) * LOOP_WIDTH });
            addLabel(message.text, x1 + LOOP_WIDTH + 2 * LABEL_GAP, y + (LOOP_HEIGHT - height) / 2);
            growBlocks(x1, x1 + LOOP_WIDTH + 2 * LABEL_GAP + width);
            y = y + rowHeight + ROW_SEPARATION;
            return;
        }
        // the label is placed over the arrow
        addLabel(message.text, (x1 + x2 - width) / 2, y);
        y = y + height + LABEL_GAP;
        arrows.push({ ...arrow, x1, y1: y, x2, y2: y });
        growBlocks(Math.min(x1, x2, (x1 + x2 - width) / 2), Math.max(x1, x2, (x1 + x2 + width) / 2));
        y = y + ROW_SEPARATION;
    };

    const placeNote = (note: Note): void => {
        const [textWidth, height] = getNoteSize(note);
        const noteParticipants = note.participants.map(getPosition);
        const [start, end] = [Math.min(...noteParticipants), Math.max(...noteParticipants)];
        const width = Math.max(textWidth, start === end ? 0 : end - start + 2 * PARTICIPANT_PADDING);
        let x1 = (start + end - width) / 2;
        if (note.position !== "over") {
            x1 = note.position === "left of" ? start - width - LABEL_GAP * 2 : end + LABEL_GAP * 2;
        }
        notes.push({
            type: ELEMENTS.SHAPE as "shape",
            x1: x1,
            y1: y,
            x2: x1 + width,
            y2: y + height,
            text: note.text,
            textSize: LABEL_SIZE,
            fillColor: STICKYNOTE_COLORS.yellow,
            strokeStyle: STROKES.NONE as "none",
        });
        growBlocks(x1, x1 + width);
        y = y + height + ROW_SEPARATION;
    };

    const placeBlockEvent = (event: BlockEvent): void => {
        const titleHeight = measureLabel(event.text)[1];
        if (!event.visible) {
            return;
        }
        if (event.type === "start") {
            stack.push({ y, x1: Infinity, x2: -Infinity, title: event.text, sections: [] });
            y = y + titleHeight + ROW_SEPARATION;
        }
        else if (event.type === "section") {
            stack[stack.length - 1]?.sections.push({ y, text: event.text });
            y = y + titleHeight + ROW_SEPARATION;
        }
        else {
            const block = stack.pop() as OpenBlock;
            const isEmpty = block.x1 > block.x2;
            const x1 = (isEmpty ? 0 : block.x1) - BLOCK_PADDING;
            const texts = [block.title, ...block.sections.map(section => section.text)];
            const titleWidth = Math.max(...texts.map(text => measureLabel(text)[0])) + BLOCK_PADDING;
            const x2 = Math.max((isEmpty ? 0 : block.x2) + BLOCK_PADDING, x1 + titleWidth);
            blocks.unshift({
                type: ELEMENTS.SHAPE as "shape",
                x1: x1,
                y1: block.y,
                x2: x2,
                y2: y,
                fillStyle: FILL_STYLES.NONE as "none",
                strokeColor: pickColor("gray", 2),
                strokeWidth: STROKE_WIDTHS.SMALL,
            });
            addTitle(block.title, x1, block.y);
            block.sections.forEach(section => {
                blockLines.push({
                    type: ELEMENTS.ARROW as "arrow",
                    x1: x1,
                    y1: section.y,
                    x2: x2,
                    y2: section.y,
                    endArrowhead: ARROWHEADS.NONE as "none",
                    strokeColor: pickColor("gray", 2),
                    strokeStyle: STROKES.DASHED as "dashed",
                    strokeWidth: STROKE_WIDTHS.SMALL,
                });
                addTitle(section.text, x1, section.y);
            });
            // the blocks that contain this block are bigger
            growBlocks(x1, x2);
            y = y + ROW_SEPARATION;
        }
    };

    events.forEach(event => {
        if (event.type === "message") {
            placeMessage(event);
        }
        else if (event.type === "note") {
            placeNote(event);
        }
        else {
            placeBlockEvent(event);
        }
    });

    // 4. participants, and the lines from each participant to the bottom of the diagram
    const headers = participants.map((participant, index): ShapeElement => {
        return {
            type: ELEMENTS.SHAPE as "shape",
            x1: positions[index] - sizes[index][0] / 2,
            y1: 0,
            x2: positions[index] + sizes[index][0] / 2,
            y2: headerHeight,
            text: participant.text,
            strokeWidth: STROKE_WIDTHS.SMALL,
        };
    });
    const lifelines = participants.map((_, index): ArrowElement => {
        return {
            type: ELEMENTS.ARROW as "arrow",
            x1: positions[index],
            y1: headerHeight,
            x2: positions[index],
            y2: y,
            endArrowhead: ARROWHEADS.NONE as "none",
            strokeColor: pickColor("gray", 1),
            strokeStyle: STROKES.DASHED as "dashed",
            strokeWidth: STROKE_WIDTHS.SMALL,
        };
    });
    return [
        ...blocks,
        ...blockLines,
        ...lifelines,
        ...headers,
        ...titles,
        ...arrows,
        ...notes,
        ...labels,
    ];
};

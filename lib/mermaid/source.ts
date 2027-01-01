// line of a mermaid diagram, with its position in the original code
export type MermaidLine = {
    text: string;
    number: number;
};

// error in the code of the diagram, with a message that can be displayed to the user
export class MermaidError extends Error {
    constructor(message: string, line?: MermaidLine) {
        super(line ? `Line ${line.number}: ${message}` : message);
        this.name = "MermaidError";
    }
}

const ENTITIES: Record<string, string> = {
    quot: `"`,
    apos: "'",
    amp: "&",
    lt: "<",
    gt: ">",
    nbsp: " ",
};

// @description get the lines of the diagram, without comments, empty lines and the optional markdown fence
// and frontmatter
export const getMermaidLines = (code: string): MermaidLine[] => {
    const lines = code.split(/\r?\n/).map((text, index) => ({ text: text.trim(), number: index + 1 }));
    const content = lines.filter(line => line.text && !line.text.startsWith("```") && !line.text.startsWith("%%"));
    if (content[0]?.text === "---") {
        const end = content.findIndex((line, index) => index > 0 && line.text === "---");
        return end > 0 ? content.slice(end + 1) : content;
    }
    return content;
};

// @description get the plain text of a label: without quotes, html tags and icons
export const parseMermaidText = (text: string): string => {
    return text.trim()
        .replace(/^"([^]*)"$/, "$1")
        .replace(/^`([^]*)`$/, "$1")
        .replace(/<br\s*\/?>|\\n/gi, "\n")
        .replace(/<\/?(b|i|u|s|em|strong|small|sub|sup|code|span|div|p|font)(\s[^>]*)?>/gi, "")
        .replace(/\bfa[a-z]?:fa-[\w-]+\s*/g, "")
        .replace(/[#&]#?(\w+);/g, (match, entity) => {
            const code = Number(entity);
            return ENTITIES[entity] ?? (code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : match);
        })
        .trim();
};

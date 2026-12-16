// piece of text of a paragraph or of an item of a list
export type ChangelogInline = {
    type: "text" | "bold" | "italic" | "code" | "link";
    text: string;
    // only for links
    url?: string;
};

// paragraph or list of a release
export type ChangelogBlock = {
    type: "paragraph";
    content: ChangelogInline[];
} | {
    type: "list";
    items: ChangelogInline[][];
};

// section of a release ("### title" in the changelog)
export type ChangelogSection = {
    title: string;
    blocks: ChangelogBlock[];
};

// release of the changelog ("## version (date) - title" in the changelog)
export type ChangelogRelease = {
    version: string;
    date: string;
    title: string;
    // introduction of the release, before the first section
    blocks: ChangelogBlock[];
    sections: ChangelogSection[];
};

// heading of a release, for example "## v0.29.0 (June 24, 2026) - Scroll and Pinch Zoom"
const RELEASE_HEADING = /^##\s+(\S+)\s+\(([^)]+)\)(?:\s+-\s+(.*))?$/;

// inline styles supported in the texts: links, bold, italic and code
// note: bold must be checked before italic, as both use asterisks
const INLINE_PATTERN = /\[([^\]]+)\]\(([^)]+)\)|\*\*([^*]+)\*\*|\*([^*]+)\*|`([^`]+)`/g;

// @description parse the inline styles of a text of the changelog
export const parseInline = (text: string): ChangelogInline[] => {
    const content: ChangelogInline[] = [];
    let lastIndex = 0;
    for (const match of text.matchAll(INLINE_PATTERN)) {
        if (match.index > lastIndex) {
            content.push({ type: "text", text: text.slice(lastIndex, match.index) });
        }
        if (match[1]) {
            content.push({ type: "link", text: match[1], url: match[2] });
        }
        else if (match[3]) {
            content.push({ type: "bold", text: match[3] });
        }
        else if (match[4]) {
            content.push({ type: "italic", text: match[4] });
        }
        else {
            content.push({ type: "code", text: match[5] });
        }
        lastIndex = match.index + match[0].length;
    }
    if (lastIndex < text.length) {
        content.push({ type: "text", text: text.slice(lastIndex) });
    }
    return content;
};

// @description parse the changelog of folio (CHANGELOG.md), with the latest release first
// note: it only supports the markdown used in the changelog: headings, paragraphs, lists and inline styles
export const parseChangelog = (text: string): ChangelogRelease[] => {
    const releases: ChangelogRelease[] = [];
    // blocks where the next paragraph or list is added: the intro of the release or the current section
    let blocks: ChangelogBlock[] | null = null;
    // lines of the paragraph that is being read
    let paragraph: string[] = [];

    // add the paragraph that is being read to the current blocks
    const closeParagraph = () => {
        if (blocks && paragraph.length > 0) {
            blocks.push({ type: "paragraph", content: parseInline(paragraph.join(" ")) });
        }
        paragraph = [];
    };

    text.split("\n").forEach(rawLine => {
        const line = rawLine.trim();
        const release = line.match(RELEASE_HEADING);
        // 1. new release
        if (release) {
            closeParagraph();
            releases.push({
                version: release[1],
                date: release[2],
                title: (release[3] || "").trim(),
                blocks: [],
                sections: [],
            });
            blocks = releases[releases.length - 1].blocks;
        }
        // 2. new section of the current release
        else if (line.startsWith("### ") && releases.length > 0) {
            closeParagraph();
            const section = { title: line.slice(4).trim(), blocks: [] };
            releases[releases.length - 1].sections.push(section);
            blocks = section.blocks;
        }
        // 3. item of a list: it is added to the previous list, or a new list is created
        else if (line.startsWith("- ") && blocks) {
            closeParagraph();
            const lastBlock = blocks[blocks.length - 1];
            const item = parseInline(line.slice(2).trim());
            if (lastBlock?.type === "list") {
                lastBlock.items.push(item);
            }
            else {
                blocks.push({ type: "list", items: [item] });
            }
        }
        // 4. empty line or other headings (like the title of the changelog): end of the paragraph
        else if (!line || line.startsWith("#")) {
            closeParagraph();
        }
        // 5. text of a paragraph
        else {
            paragraph.push(line);
        }
    });
    closeParagraph();
    return releases;
};

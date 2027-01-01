import { Fragment, useCallback, useEffect, useState } from "react";
import { EXPORT_PADDING, TRANSPARENT, ZOOM_DEFAULT } from "../constants.ts";
import { exportToDataURL } from "../lib/export.ts";
import { getElementsBoundingRectangle } from "../lib/elements.ts";
import { loadFonts } from "../lib/fonts.ts";
import { getElementsFromMermaid } from "../lib/mermaid/index.ts";
import { useEditor } from "../contexts/editor.tsx";
import { useSurface } from "../contexts/surface.tsx";
import { Button } from "./ui/button.tsx";
import { Centered } from "./ui/centered.tsx";
import { Dialog } from "./ui/dialog.tsx";
import { Overlay } from "./ui/overlay.tsx";
import type { JSX } from "react";
import type { EditorElement } from "../lib/elements.ts";

// time without changes in the code before updating the preview
const PREVIEW_DELAY = 300;

// distance from the content of the board to the new diagram
const DIAGRAM_OFFSET = 100;

const PLACEHOLDER = [
    "flowchart TD",
    "    A[Start] --> B{Is it working?}",
    "    B -->|Yes| C[Great!]",
    "    B -->|No| D[Fix it]",
    "    D --> B",
].join("\n");

type MermaidResult = {
    elements: EditorElement[];
    image?: string;
    error?: string;
};

// @description content of the mermaid dialog: the code of the diagram and its preview
export const MermaidContent = (): JSX.Element => {
    const editor = useEditor();
    const { close } = useSurface();
    const [code, setCode] = useState<string>("");
    const [result, setResult] = useState<MermaidResult>({ elements: [] });

    // update the preview when the user stops writing
    useEffect(() => {
        let cancelled = false;
        const updateResult = async () => {
            if (!code.trim()) {
                return setResult({ elements: [] });
            }
            try {
                // the size of the nodes depends on their text, that must be measured with the right font
                await loadFonts();
                const elements = getElementsFromMermaid(code);
                const image = await exportToDataURL(elements, { background: TRANSPARENT, padding: EXPORT_PADDING });
                if (!cancelled) {
                    setResult({ elements, image });
                }
            }
            catch (error: any) {
                if (!cancelled) {
                    setResult({ elements: [], error: error?.message || "The diagram can not be displayed." });
                }
            }
        };
        const timer = setTimeout(updateResult, PREVIEW_DELAY);
        return () => {
            cancelled = true;
            clearTimeout(timer);
        };
    }, [code]);

    const handleInsert = useCallback(() => {
        // the diagram is placed next to the content of the page
        const currentElements = editor.getElements();
        if (currentElements.length > 0) {
            const [[_, y1], [x2]] = getElementsBoundingRectangle(currentElements);
            editor.importElements(result.elements, x2 + DIAGRAM_OFFSET, y1);
        }
        else {
            editor.importElements(result.elements);
        }
        // display the full diagram, with some space around it for the panels of the editor
        editor.fitZoomToSelection(editor.getSelection());
        editor.setZoom(Math.min(ZOOM_DEFAULT, editor.page.zoom * 0.8));
        editor.dispatchChange();
        editor.update();
        close();
    }, [editor, result, close]);

    return (
        <Fragment>
            <div className="flex gap-4">
                <textarea
                    className="w-full h-96 p-3 font-mono text-xs rounded-lg border-1 border-gray-200 outline-none"
                    style={{ resize: "none" }}
                    aria-label="Mermaid code"
                    placeholder={PLACEHOLDER}
                    spellCheck={false}
                    autoFocus={true}
                    value={code}
                    onChange={event => setCode(event.target.value)}
                />
                <div className="w-full h-96 p-3 flex items-center justify-center rounded-lg border-1 border-gray-200 bg-gray-50 overflow-hidden">
                    {!!result.image && (
                        <img src={result.image} alt="Preview of the diagram" className="max-w-full max-h-full" />
                    )}
                    {!!result.error && (
                        <div className="text-sm text-center text-red-600" role="alert">{result.error}</div>
                    )}
                    {!result.image && !result.error && (
                        <div className="text-sm text-center text-gray-500">The preview of the diagram is displayed here.</div>
                    )}
                </div>
            </div>
            <div className="flex justify-end gap-2 mt-4">
                <Button variant="secondary" onClick={() => close()}>Cancel</Button>
                <Button disabled={result.elements.length === 0} onClick={handleInsert}>Insert diagram</Button>
            </div>
        </Fragment>
    );
};

// @description dialog to convert a mermaid diagram to elements of the board
export const Mermaid = (): JSX.Element => {
    const { close } = useSurface();
    return (
        <Fragment>
            <Overlay className="z-50" onClick={() => close()} />
            <Centered className="fixed z-50 h-full pointer-events-none">
                <Dialog.Content className="relative w-full max-w-4xl pointer-events-auto">
                    <Dialog.Close onClick={() => close()} />
                    <Dialog.Header>
                        <Dialog.Title>Insert Mermaid diagram</Dialog.Title>
                        <Dialog.Description>Write or paste a flowchart or a sequence diagram.</Dialog.Description>
                    </Dialog.Header>
                    <Dialog.Body>
                        <MermaidContent />
                    </Dialog.Body>
                </Dialog.Content>
            </Centered>
        </Fragment>
    );
};

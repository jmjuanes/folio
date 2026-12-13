import React from "react";
import { useMount, useDebounce } from "react-use";
import { TOOLS } from "../constants.ts";
import { createEditor } from "../lib/editor.ts";
import { defaultTools } from "../lib/tools/index.ts";
import { Loading } from "../components/loading.jsx";
import { promisifyValue } from "../lib/utils/promises.js";
import { loadFonts } from "../lib/fonts.ts";
import { updateArrowBindings } from "../lib/arrows.ts";
import { usePreferences } from "./preferences.tsx";

export type Editor = any;

export type EditorProviderProps = {
    data?: any;
    // name of the document, only used by the editor (for example, as the name of the exported files)
    title?: string;
    tools?: any;
    onChange?: (data: any) => void;
    children: React.ReactNode;
};

// @private Shared editor context
export const EditorContext = React.createContext<[Editor | null, number] | null>(null);

// @description use editor hook
export const useEditor = (): Editor => {
    const editor = React.useContext(EditorContext)?.[0];
    if (!editor) {
        throw new Error("Cannot call 'useEditor' outside <EditorProvider>.");
    }
    return editor;
};

// @description Editor provider component
// @param {object} store store instace for accessing and saving data
// @param {React Children} children React children to render
export const EditorProvider = (props: EditorProviderProps): React.JSX.Element => {
    const [editor, setEditor] = React.useState<Editor | null>(null);
    const [update, setUpdate] = React.useState(0);
    const [dataToDispatch, setDataToDispatch] = React.useState(null);
    const currentPageId = React.useRef<string | null>(null); // track the current page id

    const pendingData = React.useRef<any>(null); // data not saved yet
    const handleChange = React.useRef(props.onChange); // always the latest onChange listener
    handleChange.current = props.onChange;

    // debounce saving data into the store
    useDebounce(() => {
        if (dataToDispatch && typeof props.onChange === "function") {
            pendingData.current = null;
            props.onChange(dataToDispatch);
        }
    }, 250, [editor, dataToDispatch]);

    // save the pending data when the editor is unmounted (for example, when navigating
    // to another document or module before the debounce is finished)
    React.useEffect(() => {
        return () => {
            if (pendingData.current && typeof handleChange.current === "function") {
                handleChange.current(pendingData.current);
            }
        };
    }, []);

    // dispatch a change event
    const dispatchDataChange = React.useCallback(() => {
        editor.updatedAt = Date.now(); // save the last update time
        pendingData.current = editor.toJSON();
        setDataToDispatch(pendingData.current);
    }, [editor, setDataToDispatch]);

    // dispatch an update event
    // note: the bound ends of the arrows follow the elements, so their position is updated before rendering
    const dispatchUpdate = React.useCallback(() => {
        updateArrowBindings(editor?.elements || []);
        setUpdate((-1) * update);
    }, [editor, update, setUpdate]);

    // reset the current tool when we change the current page or the readonly state
    React.useEffect(() => {
        if (editor && editor?.page) {
            // case 1: page is now in readonly mode
            if (editor.page.readonly) {
                editor.setCurrentTool(TOOLS.DRAG);
                // const readonlyTools = availableTools.filter(tool => !!tool.allowedInReadonly);
                // // check if the current active tool is a readonly tool
                // if (!readonlyTools.some(tool => tool.id === editor.state.tool && readonlyTools.length > 0)) {
                //     editor.setCurrentTool(readonlyTools[0]?.id || TOOLS.SELECT);
                // }
            }
            // case 2: we have changed to a new page
            else if (currentPageId.current !== editor.page.id) {
                editor.setCurrentTool(TOOLS.SELECT);
            }
            // make sure that we update the current page id reference
            currentPageId.current = editor?.page?.id || null;
        }
    }, [editor, editor?.page?.id, editor?.page?.readonly, editor?.activeTool]);

    // keep the preferences and the title of the document in the editor, as they are not saved in the document
    // note: preferences are also read by the tools (for example, to snap elements)
    const preferences = usePreferences();
    React.useEffect(() => {
        if (editor) {
            editor.preferences = preferences;
            editor.title = props.title || "Untitled";
        }
    }, [editor, preferences, props.title]);

    // On mount, import data to create the editor
    // TODO: we would need to handle errors when importing editor data
    useMount(() => {
        // note: fonts are loaded before creating the editor, as the size of the texts is measured
        // when the document is opened
        Promise.all([promisifyValue(props.data), loadFonts()])
            .then(([initialData]) => {
                setEditor(createEditor({
                    data: initialData,
                    tools: props.tools || defaultTools,
                }));
            })
            .catch(error => {
                console.error(error);
                setEditor(createEditor({}));
            });
    });

    // If editor is not available (yet), do not render
    if (!editor) {
        return <Loading />;
    }

    // assign additional editor methods
    editor.dispatchChange = dispatchDataChange;
    editor.update = dispatchUpdate;

    // Render editor context provider
    return (
        <EditorContext value={[editor, update]}>
            <div className={"relative overflow-hidden h-full w-full select-none"}>
                {props.children}
            </div>
        </EditorContext>
    );
};

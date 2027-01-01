import { uid } from "uid/secure";
import {
    CHANGES,
    DEFAULTS,
    ELEMENTS,
    FIELDS,
    PASTE_OFFSET,
    ZOOM_DEFAULT,
    ASSETS,
    TOOLS,
    TEXT_BOX_MIN_WIDTH,
} from "../constants.ts";
import { blobToDataUrl } from "./utils/blob.js";
import { loadImage } from "./utils/image.js";
import { isLink } from "./utils/link.js";
import { copyTextToClipboard, getClipboardContents } from "./utils/clipboard.js";
import {
    getElementConfig,
    createElement,
    updateTextElementSize,
    getElementDisplayName,
    getElementsBoundingRectangle,
} from "./elements.ts";
import {
    getZoomToFitElements,
    getTranslateCoordinatesForNewZoom,
    parseZoomValue,
} from "./zoom.ts";
import { PointerManager } from "./pointer.ts";
import { normalizeDocument, serializeDocument } from "./document.ts";
import { getBoxCorners } from "./box.ts";
import { updateArrowBindings } from "./arrows.ts";
import { getPreferences } from "./preferences.ts";
import { getBoundingRectangle } from "./utils/math.ts";
import type { EditorElement } from "./elements.ts";
import type { Asset, FolioDocument } from "./document.ts";
import type { Preferences } from "./preferences.ts";

// page of the editor: a page of the document with the state of the editor (history, zoom...)
export type EditorPage = {
    id: string;
    title: string;
    readonly: boolean;
    history: HistoryEntry[];
    historyIndex: number;
    translateX: number;
    translateY: number;
    zoom: number;
    // group that is being edited, its elements can be selected individually
    activeGroup: string | null;
};

// change of the values of the elements (create, update or remove)
export type ElementsChange = {
    type: string;
    elements: {
        id: string;
        prevValues: Record<string, any> | null;
        newValues: Record<string, any> | null;
    }[];
    // consecutive updates of the same elements and keys are merged in the same entry
    ids?: string | false;
    keys?: string | false;
};

// change of the order of the elements: ids of the elements of the page before and after the change
export type OrderChange = {
    type: string;
    prevOrder: string[];
    newOrder: string[];
};

export type HistoryChange = ElementsChange | OrderChange;

// an entry can contain more than one change (for example, removing elements and updating the groups)
export type HistoryEntry = HistoryChange | HistoryChange[];

export type EditorTool = {
    id: string;
    [key: string]: any;
};

export type EditorOptions = {
    data?: FolioDocument;
    tools?: any[];
};

export type Editor = {
    id: string;
    version: number;
    pages: EditorPage[];
    page: EditorPage;
    // all the elements of the document: the order of the elements is their position in this list
    elements: EditorElement[];
    assets: Record<string, Asset>;
    background: string;
    // default values of the new elements
    defaults: Record<string, any>;
    updatedAt: number;
    width: number;
    height: number;
    tools: EditorTool[];
    activeTool: EditorTool | null;
    toolLocked: boolean;
    snaps: any[];
    pointer: PointerManager;
    // set by the editor context: the name of the document, the preferences of the user (the default
    // preferences until the context sets them), and the functions to save the document and to render the editor again
    title?: string;
    preferences: Preferences;
    dispatchChange: () => void;
    update: () => void;
    // methods used internally by the editor
    getElements: (pageId?: string) => EditorElement[];
    getSelection: () => EditorElement[];
    getPage: (id: string | EditorPage) => EditorPage | undefined;
    addHistory: (entry: HistoryEntry) => void;
    addAsset: (src: string) => string;
    [key: string]: any;
};

// @private clipboard key
const CLIPBOARD_KEY = "folio:::";

// @private generate a random ID
const generateRandomId = (): string => uid(20);

// @private get the ids of the provided elements
const getIds = (elements: EditorElement[]): string[] => {
    return elements.map(element => element.id);
};

// @private get the groups of the provided elements
const getGroups = (elements: EditorElement[]): Set<string> => {
    return new Set(elements.map(element => element.group).filter(Boolean) as string[]);
};

// @private select all the elements of the groups that have a selected element
// note: the elements of the active group are selected individually
const selectGroups = (editor: Editor): void => {
    const groups = getGroups(editor.getSelection());
    groups.delete(editor.page.activeGroup as string);
    editor.getElements().forEach(element => {
        if (element.group && groups.has(element.group)) {
            element.selected = true;
        }
    });
};

// @private remove the provided groups if they have only one element in the page, and
// return the change to register in the history (or null if no group has been removed)
const removeSingleElementGroups = (editor: Editor, groups: Set<string>): HistoryChange | null => {
    const elements = Array.from(groups).flatMap(group => {
        const elementsInGroup = editor.getElements().filter(element => element.group === group);
        return elementsInGroup.length === 1 ? elementsInGroup : [];
    });
    if (elements.length === 0) {
        return null;
    }
    const change: HistoryChange = {
        type: CHANGES.UPDATE,
        elements: elements.map(element => ({
            id: element.id,
            prevValues: {
                [FIELDS.GROUP]: element.group,
            },
            newValues: {
                [FIELDS.GROUP]: null,
            },
        })),
    };
    elements.forEach(element => {
        if (editor.page.activeGroup === element.group) {
            editor.page.activeGroup = null;
        }
        element[FIELDS.GROUP] = null;
    });
    return change;
};

// @description sort the elements with the provided ids following the order of the ids
// note: the elements keep the positions that they occupy in the list of elements, so the
// rest of elements (for example, elements of other pages) are not moved
export const setElementsOrder = (editor: Editor, ids: string[]): void => {
    const order = new Map(ids.map((id, index) => [id, index]));
    const positions: number[] = [];
    const elements: EditorElement[] = [];
    editor.elements.forEach((element, index) => {
        if (order.has(element.id)) {
            positions.push(index);
            elements.push(element);
        }
    });
    elements.sort((a, b) => (order.get(a.id) as number) - (order.get(b.id) as number));
    positions.forEach((position, index) => {
        editor.elements[position] = elements[index];
    });
};

// @private split the elements in units that are moved together: all the elements of a group are a single
// unit, unless groups are splitted (for example, when moving elements inside the active group)
const getOrderUnits = (elements: EditorElement[], splitGroups: boolean): EditorElement[][] => {
    const units: EditorElement[][] = [];
    const groups = new Map<string, EditorElement[]>();
    elements.forEach(element => {
        if (!splitGroups && element.group) {
            if (!groups.has(element.group)) {
                groups.set(element.group, []);
                units.push(groups.get(element.group) as EditorElement[]);
            }
            groups.get(element.group)?.push(element);
        }
        else {
            units.push([element]);
        }
    });
    return units;
};

// @description move the provided elements forward (sign > 0) or backward (sign < 0) one position,
// or to the front or to the back if absolute is true
// note: groups are moved as a single unit, except when moving elements inside the active group
export const moveElementsOrder = (editor: Editor, elements: EditorElement[], sign: number, absolute: boolean): void => {
    const activeGroup = editor.page.activeGroup;
    const allPageElements = editor.getElements();
    const inActiveGroup = !!activeGroup && elements.every(element => element.group === activeGroup);
    const scope = inActiveGroup ? allPageElements.filter(element => element.group === activeGroup) : allPageElements;
    const selected = new Set(getIds(elements));
    const isSelected = (unit: EditorElement[]) => unit.some(element => selected.has(element.id));
    let units = getOrderUnits(scope, inActiveGroup);
    if (absolute) {
        const moving = units.filter(unit => isSelected(unit));
        const others = units.filter(unit => !isSelected(unit));
        units = sign > 0 ? [...others, ...moving] : [...moving, ...others];
    }
    // each selected unit is swapped with the next (or previous) unit that is not selected
    else if (sign > 0) {
        for (let i = units.length - 2; i >= 0; i--) {
            if (isSelected(units[i]) && !isSelected(units[i + 1])) {
                [units[i], units[i + 1]] = [units[i + 1], units[i]];
            }
        }
    }
    else {
        for (let i = 1; i < units.length; i++) {
            if (isSelected(units[i]) && !isSelected(units[i - 1])) {
                [units[i - 1], units[i]] = [units[i], units[i - 1]];
            }
        }
    }
    const prevOrder = getIds(allPageElements);
    setElementsOrder(editor, getIds(units.flat()));
    const newOrder = getIds(editor.getElements());
    if (prevOrder.join(",") !== newOrder.join(",")) {
        editor.addHistory({
            type: CHANGES.ORDER,
            prevOrder: prevOrder,
            newOrder: newOrder,
        });
    }
};

// @private apply the provided change to the editor (undo or redo)
const applyHistoryChange = (editor: Editor, change: HistoryChange, undo: boolean): void => {
    if (change.type === CHANGES.ORDER) {
        const orderChange = change as OrderChange;
        return setElementsOrder(editor, undo ? orderChange.prevOrder : orderChange.newOrder);
    }
    const elementsChange = change as ElementsChange;
    const ids = new Set(elementsChange.elements.map(item => item.id));
    // create and remove are the inverse changes
    const type = (undo && change.type === CHANGES.CREATE) ? CHANGES.REMOVE : ((undo && change.type === CHANGES.REMOVE) ? CHANGES.CREATE : change.type);
    if (type === CHANGES.CREATE) {
        // note: elements are added at the end, the order change of the same entry moves them to their position
        elementsChange.elements.forEach(item => {
            editor.elements.push({ ...(undo ? item.prevValues : item.newValues) } as EditorElement);
        });
    }
    else if (type === CHANGES.REMOVE) {
        editor.elements = editor.elements.filter(element => !ids.has(element.id));
    }
    else if (type === CHANGES.UPDATE) {
        elementsChange.elements.forEach(item => {
            const element = editor.elements.find(el => el.id === item.id);
            if (element) {
                Object.assign(element, undo ? item.prevValues : item.newValues);
            }
        });
    }
};

// @private parse text data to editor
const parseTextDataToEditor = (editor: Editor, content: string = "", x: number | null = null, y: number | null = null): Promise<any> => {
    if (typeof content === "string") {
        if (content?.startsWith(CLIPBOARD_KEY)) {
            const data = JSON.parse(content.split(CLIPBOARD_KEY)[1].trim());
            // we need to register the provided assets in the new assets object
            // to prevent different assets ids, we will use a map to convert provided
            // assets ids to new assets ids
            const assetMap: Record<string, string> = {};
            Object.entries(data?.assets || {}).forEach(([assetId, asset]: [string, any]) => {
                if (asset?.src) {
                    assetMap[assetId] = editor.addAsset(asset.src);
                }
            });
            // paste provided elements
            const elements = (data?.elements || []).map((originalElement: EditorElement) => {
                const element = { ...originalElement };
                if (!!element.assetId && !!assetMap[element.assetId]) {
                    element.assetId = assetMap[element.assetId];
                }
                return element;
            });
            const bounds = getElementsBoundingRectangle(data?.elements || []);
            const dx = x ? x - bounds[0][0] : 0;
            const dy = y ? y - bounds[0][1] : 0;
            editor.importElements(elements, dx, dy);
            return Promise.resolve(true);
        }
        // check for text containing a link
        else if (isLink(content.trim())) {
            return editor.addBookmarkElement(content.trim(), x, y);
        }
        // create a new text element
        return editor.addTextElement(content, x, y);
    }
    // no valid text, reject promise
    return Promise.reject(null);
};

// @private create a new page
const createPage = (page: any, index: number = 0): EditorPage => {
    return {
        id: page?.id || generateRandomId(),
        title: page?.title || `Page ${index + 1}`,
        history: page?.history || [],
        historyIndex: page?.historyIndex ?? 0,
        translateX: page?.translateX ?? 0,
        translateY: page?.translateY ?? 0,
        zoom: page?.zoom ?? ZOOM_DEFAULT,
        activeGroup: null,
        readonly: !!page?.readonly,
    };
};

// @description generate default values for new elements
export const getDefaults = (): Record<string, any> => {
    return {
        fillColor: DEFAULTS.FILL_COLOR,
        fillStyle: DEFAULTS.FILL_STYLE,
        strokeWidth: DEFAULTS.STROKE_WIDTH,
        strokeColor: DEFAULTS.STROKE_COLOR,
        strokeStyle: DEFAULTS.STROKE_STYLE,
        textColor: DEFAULTS.TEXT_COLOR,
        textFont: DEFAULTS.TEXT_FONT,
        textSize: DEFAULTS.TEXT_SIZE,
        textAlign: DEFAULTS.TEXT_ALIGN,
        [FIELDS.TEXT_VERTICAL_ALIGN]: DEFAULTS.TEXT_VERTICAL_ALIGN,
        shape: DEFAULTS.SHAPE,
        [FIELDS.ARROW_SHAPE]: DEFAULTS.ARROW_SHAPE,
        startArrowhead: DEFAULTS.ARROWHEAD_START,
        endArrowhead: DEFAULTS.ARROWHEAD_END,
        opacity: DEFAULTS.OPACITY,
        [FIELDS.NOTE_COLOR]: DEFAULTS.NOTE_COLOR,
        [FIELDS.STICKER]: DEFAULTS.STICKER,
    };
};

// @description generate the state of the editor from a saved document
// note: the saved document is converted to the state of the editor with normalizeDocument
export const getEditorStateFromInitialData = (initialData: any) => {
    const data = normalizeDocument(initialData || {});
    const pages = data.pages.map((page: any, index: number) => {
        return createPage(page, index);
    });
    return {
        id: initialData?.id || generateRandomId(),
        version: data.version,
        pages: pages,
        page: pages[0],
        elements: data.elements as EditorElement[],
        assets: data.assets as Record<string, Asset>,
        background: data.background as string,
    };
};

// @description create a new editor
export const createEditor = (options: EditorOptions = {}): Editor => {
    const editor = {} as Editor;

    Object.assign(editor, {
        ...getEditorStateFromInitialData(options?.data || {}),
        defaults: getDefaults(),
        updatedAt: Date.now(),

        // @description tools registry
        tools: (options?.tools || []).map(Tool => {
            return new Tool(editor);
        }),
        activeTool: null,
        toolLocked: false,

        // preferences of the user (replaced by the editor context)
        preferences: getPreferences(),

        // active snaps edges and points
        snaps: [],

        // pointer manager and pointers list
        pointer: new PointerManager(editor),

        // @description editor size
        width: 0,
        height: 0,

        // @description load editor from JSON
        fromJSON: (data: FolioDocument) => {
            Object.assign(editor, getEditorStateFromInitialData(data));
        },

        // @description export editor to JSON
        // note: the state of the editor is converted to the saved format with serializeDocument
        // note: the position of the bound ends of the arrows is updated before saving the document
        toJSON: (): FolioDocument => {
            updateArrowBindings(editor.elements);
            return serializeDocument(editor);
        },

        // @description reset editor
        reset: () => {
            editor.fromJSON({});
        },

        //
        // Defaults api
        //

        // @description get defaults
        getDefaults: () => {
            return editor.defaults;
        },

        // @description update defaults
        setDefaults: (newDefaults: Record<string, any>) => {
            Object.assign(editor.defaults, newDefaults);
        },

        // @description get a single default field
        getDefaultValue: (key: string, defaultValue?: any) => {
            return editor.defaults[key] ?? defaultValue;
        },

        // @description set a single default field
        setDefaultValue: (key: string, value: any) => {
            editor.defaults[key] = value;
        },

        //
        // Pages API
        //

        // @description get the list of available pages
        getPages: (): EditorPage[] => editor.pages,

        // @description get a page by id
        getPage: (id: string | EditorPage): EditorPage | undefined => {
            return editor.pages.find(page => page.id === id || page === id);
        },

        // @description add a new page
        addPage: (data: any = {}, index: number | null = null, setNewPageAsActive: boolean = true) => {
            const newPage = createPage(data, editor.pages.length);
            // 1. insert the page in the specified index (if provided)
            if (index !== null && index >= 0 && index < editor.pages.length) {
                editor.pages.splice(index, 0, newPage);
            }
            else {
                editor.pages.push(newPage);
            }
            // 2. check if we need to set the new page as active
            if (setNewPageAsActive) {
                editor.setActivePage(newPage.id);
            }
        },

        // @description remove the provided page
        removePage: (id: string | EditorPage) => {
            const pageId = (id as EditorPage)?.id || id;
            // removing pages is only supported if we have more than one page
            if (editor.pages.length > 1) {
                editor.pages = editor.pages.filter(page => {
                    return page.id !== pageId;
                });
                // remove all elements of the removed page
                editor.elements = editor.elements.filter(el => el.page !== pageId);
                // check if the removed page is the current active page
                if (editor.page === id || editor.page.id === pageId) {
                    editor.page = editor.pages[0];
                }
            }
        },

        // @description move page to the specified index
        movePage: (id: string | EditorPage, nextIndex: number) => {
            const prevIndex = editor.pages.findIndex(p => p.id === id || p === id);
            if (prevIndex !== nextIndex) {
                const page = editor.pages[prevIndex];
                editor.pages.splice(prevIndex, 1);
                editor.pages.splice(nextIndex, 0, page);
            }
        },

        // @description duplicate the provided page
        duplicatePage: (id: string | EditorPage, index: number | null = null, setAsActive: boolean = true) => {
            const page = editor.getPage(id);
            const newPageId = generateRandomId();
            const newPageData = {
                id: newPageId,
                title: "Copy of " + (page?.title || "-"),
            };
            // 1. duplicate elements (keeping their order)
            const pageElements = editor.elements.filter(el => el.page === page?.id);
            const newElements = pageElements.map(el => ({
                ...el,
                id: generateRandomId(),
                page: newPageId,
            }));
            // 2. add page
            editor.addPage(newPageData, index, setAsActive);
            // 3. add elements
            editor.elements.push(...newElements);
        },

        // @description clear the content of the provided page
        clearPage: (id: string = "") => {
            // 1. remove all elements on this page
            editor.elements = editor.elements.filter(element => {
                return element.page !== id;
            });
            // 2. reset page attributes
            Object.assign(editor.getPage(id) as EditorPage, {
                history: [],
                historyIndex: 0,
                activeGroup: null,
                translateX: 0,
                translateY: 0,
                zoom: ZOOM_DEFAULT,
            });
        },

        // @description get active page
        getActivePage: (): EditorPage => editor.page,

        // @description set active page
        setActivePage: (id: string | EditorPage) => {
            const pageId = (id as EditorPage)?.id || id;
            // 1. reset state in all elements of that page
            editor.elements.forEach(element => {
                if (element.page === pageId) {
                    element[FIELDS.SELECTED] = false;
                    element[FIELDS.EDITING] = false;
                }
            });
            // 2. find and set active page
            editor.page = editor.pages.find(page => page.id === pageId) as EditorPage;
        },

        //
        // Assets api
        //

        // @description get an asset by ID
        getAsset: (id: string): Asset | null => {
            return editor.assets[id] || null;
        },

        // @description add a new image asset from its data url, and return the id of the asset
        // note: if the image is already registered, the existing asset is returned
        addAsset: (src: string): string => {
            let assetId = Object.keys(editor.assets).find(id => {
                return editor.assets[id].src === src;
            });
            if (!assetId) {
                assetId = generateRandomId();
                editor.assets[assetId] = {
                    type: ASSETS.IMAGE as "image",
                    src: src,
                };
            }
            return assetId;
        },

        //
        // Elements API
        //

        // @description get an element by ID
        getElement: (id: string): EditorElement | undefined => {
            return editor.elements.find(el => el.id === id);
        },

        // @description get all elements of the provided page (default: current page), in their order
        getElements: (pageId?: string): EditorElement[] => {
            const id = pageId || editor.page.id;
            return editor.elements.filter(el => el.page === id);
        },

        // @description add new elements into editor
        // note: new elements are added at the end, so they are displayed over the other elements
        addElements: (elements: EditorElement[]) => {
            if (elements && elements.length > 0) {
                // 1. fix elements values
                elements.forEach(element => {
                    element[FIELDS.PAGE] = element[FIELDS.PAGE] || editor.page.id;
                    element[FIELDS.NAME] = element[FIELDS.NAME] || getElementDisplayName(element);
                });
                // 2. register element create in the history
                editor.addHistory({
                    type: CHANGES.CREATE,
                    elements: elements.map(element => ({
                        id: element.id,
                        prevValues: null,
                        newValues: {
                            ...element,
                            selected: false,
                        },
                    })),
                });
                // 3. add new elements
                editor.elements.push(...elements);
            }
        },

        // @description remove provided elements from editor
        removeElements: (elements: EditorElement[]) => {
            if (elements && elements.length > 0) {
                const changes: HistoryChange[] = [];
                const prevOrder = getIds(editor.getElements());
                // 1. register element remove in the history
                changes.push({
                    type: CHANGES.REMOVE,
                    elements: elements.map(element => ({
                        id: element.id,
                        prevValues: {
                            ...element,
                            selected: false,
                            erased: false,
                        },
                        newValues: null,
                    })),
                });
                // 2. remove the elements
                const elementsToRemove = new Set(getIds(elements));
                editor.elements = editor.elements.filter(element => {
                    return !elementsToRemove.has(element.id);
                });
                // 3. remove the groups that have only one element after removing the elements
                const groupsChange = removeSingleElementGroups(editor, getGroups(elements));
                if (groupsChange) {
                    changes.push(groupsChange);
                }
                // 4. register the order of the elements, so the removed elements are restored
                // in their position when this change is undone
                changes.push({
                    type: CHANGES.ORDER,
                    prevOrder: prevOrder,
                    newOrder: getIds(editor.getElements()),
                });
                // 5. register history changes
                editor.addHistory(changes);
            }
        },

        // @description update specified attributes from provided elements
        updateElements: (elements: EditorElement[], keys: string[], values: any[], groupChanges: boolean = true) => {
            // 0. get elements to update
            const elementsToChange = (elements || []).filter(el => {
                return keys.every(key => {
                    if (typeof el[key] !== "undefined") {
                        const isValueAllowed = getElementConfig(el)?.isValueAllowed;
                        if (typeof isValueAllowed !== "function" || values.every(v => isValueAllowed(key, v))) {
                            return true;
                        }
                    }
                    // default: not allowed to change
                    return false;
                });
            });
            if (elementsToChange.length > 0) {
                // 1. register element update in the history
                const changedKeysByElement = new Map<string, Set<string>>();
                const newValuesByElement = new Map<string, EditorElement>();
                editor.addHistory({
                    type: CHANGES.UPDATE,
                    ids: groupChanges && getIds(elementsToChange).join(","),
                    keys: groupChanges && keys.join(","),
                    elements: elementsToChange.map(element => {
                        // we need to check the fields that the element has updated internally
                        const changedKeys = new Set(keys);
                        const elementConfig = getElementConfig(element);
                        const clonedElement = Object.assign({}, element);
                        keys.forEach((key, index) => {
                            clonedElement[key] = values[index];
                        });
                        if (typeof elementConfig?.onUpdate === "function") {
                            elementConfig.onUpdate(clonedElement, changedKeys);
                        }
                        // run getUpdatedFields to check if the element has updated any other field internally
                        if (typeof elementConfig?.getUpdatedFields === "function") {
                            elementConfig.getUpdatedFields(clonedElement, element)?.forEach(key => {
                                changedKeys.add(key);
                            });
                        }
                        changedKeysByElement.set(element.id, changedKeys);
                        newValuesByElement.set(element.id, clonedElement);
                        return {
                            id: element.id,
                            prevValues: Object.fromEntries(Array.from(changedKeys).map(key => {
                                return [key, element[key]];
                            })),
                            newValues: Object.fromEntries(Array.from(changedKeys).map(key => {
                                return [key, clonedElement[key]];
                            })),
                        };
                    }),
                });
                // 2. update the elements
                elementsToChange.forEach(element => {
                    const changedKeys = changedKeysByElement.get(element.id) as Set<string>;
                    const newValues = newValuesByElement.get(element.id) as EditorElement;
                    changedKeys.forEach(key => {
                        element[key] = newValues[key];
                    });
                });
            }
            // 3. update defaults
            keys.forEach((key, index) => {
                editor.defaults[key] = values[index];
            });
        },

        // @description import elements into editor
        // note: elements are added at the end, or after the last element of the active group
        importElements: (elements: EditorElement[], dx: number | null = null, dy: number | null = null, group: string | null = null) => {
            editor.clearSelection();
            const activeGroup = editor.page?.activeGroup;
            // new ids of the groups of the imported elements
            // note: groups with only one imported element are not kept
            const groups = new Map<string, string>();
            Array.from(getGroups(elements)).forEach(id => {
                if (elements.filter(element => element.group === id).length > 1) {
                    groups.set(id, generateRandomId());
                }
            });
            // the provided group is only assigned when more than one element is imported
            const newGroup = group && elements.length > 1 ? group : null;
            // new ids of the imported elements, used to keep the arrows bound to imported elements
            const newIds = elements.map(() => generateRandomId());
            const ids = new Map<string, string>(elements.map((element, index) => [element.id, newIds[index]]));
            const prevPageElements = editor.getElements();
            const bounds = getElementsBoundingRectangle(elements);
            const x = typeof dx === "number" ? dx : ((-1) * editor.page.translateX + editor.width / 2) - (bounds[1][0] - bounds[0][0]) / 2;
            const y = typeof dy === "number" ? dy : ((-1) * editor.page.translateY + editor.height / 2) - (bounds[1][1] - bounds[0][1]) / 2;
            // 1. process new elements
            const newElements = elements.map((element, index) => {
                // 1.1 prepare new element configuration
                // note: new elements are added to the active group
                const newElement: EditorElement = {
                    ...element,
                    [FIELDS.VERSION]: 0,
                    [FIELDS.ID]: newIds[index],
                    [FIELDS.PAGE]: editor.page.id,
                    x1: element.x1 + x,
                    x2: element.x2 + x,
                    y1: element.y1 + y,
                    y2: element.y2 + y,
                    [FIELDS.SELECTED]: true,
                    [FIELDS.GROUP]: activeGroup || newGroup || groups.get(element.group as string) || null,
                    // note: elements without name are not a copy of other elements (for example, generated diagrams)
                    [FIELDS.NAME]: element[FIELDS.NAME] ? "Copy of " + element[FIELDS.NAME] : getElementDisplayName(element),
                };
                // arrows are only bound to the imported elements
                if (element.type === ELEMENTS.ARROW) {
                    newElement[FIELDS.START_ELEMENT] = ids.get(element[FIELDS.START_ELEMENT]) || null;
                    newElement[FIELDS.END_ELEMENT] = ids.get(element[FIELDS.END_ELEMENT]) || null;
                }
                // 1.2 check if this element has an onDuplicate listener defined
                getElementConfig(element)?.onDuplicate?.(newElement, x, y);
                return newElement;
            });
            // 2. insert new elements
            editor.elements.push(...newElements);
            const changes: HistoryChange[] = [{
                type: CHANGES.CREATE,
                elements: newElements.map(element => ({
                    id: element.id,
                    prevValues: null,
                    newValues: {
                        ...element,
                        selected: false,
                    },
                })),
            }];
            // 3. new elements of the active group are moved after the last element of the group
            if (activeGroup) {
                const lastIndex = prevPageElements.map(el => el.group).lastIndexOf(activeGroup);
                if (lastIndex > -1 && lastIndex < prevPageElements.length - 1) {
                    const newOrder = [
                        ...getIds(prevPageElements.slice(0, lastIndex + 1)),
                        ...getIds(newElements),
                        ...getIds(prevPageElements.slice(lastIndex + 1)),
                    ];
                    setElementsOrder(editor, newOrder);
                    changes.push({
                        type: CHANGES.ORDER,
                        prevOrder: getIds(prevPageElements),
                        newOrder: newOrder,
                    });
                }
            }
            // 4. register history change
            editor.addHistory(changes);
        },

        // @description export elements as JSON
        exportElements: (elementsToExport: EditorElement[] | null = null) => {
            const elements = elementsToExport || editor.getElements();
            return {
                elements: elements,
                assets: elements.reduce((assets: Record<string, Asset>, element) => {
                    // copy only assets in the current selection
                    if (element.assetId && editor.assets[element.assetId]) {
                        assets[element.assetId] = editor.assets[element.assetId];
                    }
                    return assets;
                }, {}),
            };
        },

        // @description duplicate provided elements
        duplicateElements: (elements: EditorElement[]) => {
            const bounds = getElementsBoundingRectangle(elements || []);
            return editor.importElements(elements, (bounds[1][0] + PASTE_OFFSET) - bounds[0][0], 0);
        },

        // @description lock elements
        lockElements: (elements: EditorElement[]) => {
            // 1. get elements to lock
            const elementsToUpdate = elements.filter(el => !el.locked);
            // 2. register history change
            editor.addHistory({
                type: CHANGES.UPDATE,
                elements: elementsToUpdate.map(element => ({
                    id: element.id,
                    prevValues: {
                        [FIELDS.LOCKED]: false,
                    },
                    newValues: {
                        [FIELDS.LOCKED]: true,
                    },
                })),
            });
            // 3. lock all provided elements
            elementsToUpdate.forEach(element => element[FIELDS.LOCKED] = true);
        },

        // @description unlock provided elements
        unlockElements: (elements: EditorElement[]) => {
            // 1. get elements to unlock
            const elementsToUpdate = elements.filter(el => el.locked);
            // 2. register history change
            editor.addHistory({
                type: CHANGES.UPDATE,
                elements: elementsToUpdate.map(element => ({
                    id: element.id,
                    prevValues: {
                        [FIELDS.LOCKED]: true,
                    },
                    newValues: {
                        [FIELDS.LOCKED]: false,
                    },
                })),
            });
            // 3. unlock all provided elements
            elementsToUpdate.forEach(element => element[FIELDS.LOCKED] = false);
        },

        // @description bring provided elements forward
        bringElementsForward: (elements: EditorElement[]) => {
            return moveElementsOrder(editor, elements, +1, false);
        },

        // @description send provided elements backward
        sendElementsBackward: (elements: EditorElement[]) => {
            return moveElementsOrder(editor, elements, -1, false);
        },

        // @description bring provided elements to front
        bringElementsToFront: (elements: EditorElement[]) => {
            return moveElementsOrder(editor, elements, +1, true);
        },

        // @description send provided elements to back
        sendElementsToBack: (elements: EditorElement[]) => {
            return moveElementsOrder(editor, elements, -1, true);
        },

        // @description check if the provided elements can be grouped: more than one element that are not
        // already in the same group, and no group is being edited (groups can not be nested)
        canGroupElements: (elements: EditorElement[]): boolean => {
            if (editor.page.activeGroup || elements.length < 2) {
                return false;
            }
            return getGroups(elements).size !== 1 || elements.some(element => !element.group);
        },

        // @description group the provided elements
        // note: all the elements of the groups of the provided elements are included in the new group
        // note: the elements of a group must be consecutive, so the elements are moved to the
        // position of the last element of the group
        groupElements: (elements: EditorElement[]) => {
            if (!editor.canGroupElements(elements)) {
                return;
            }
            const groupId = generateRandomId();
            const groups = getGroups(elements);
            const selected = new Set(getIds(elements));
            const allPageElements = editor.getElements();
            const groupElements = allPageElements.filter(element => {
                return selected.has(element.id) || (!!element.group && groups.has(element.group));
            });
            const groupIds = new Set(getIds(groupElements));
            const lastElement = groupElements[groupElements.length - 1];
            // 1. calculate the new order of the elements of the page
            const newOrder: string[] = [];
            allPageElements.forEach(element => {
                if (!groupIds.has(element.id)) {
                    newOrder.push(element.id);
                }
                if (element === lastElement) {
                    newOrder.push(...getIds(groupElements));
                }
            });
            // 2. register the changes in the history
            editor.addHistory([
                {
                    type: CHANGES.UPDATE,
                    elements: groupElements.map(element => ({
                        id: element.id,
                        prevValues: {
                            [FIELDS.GROUP]: element[FIELDS.GROUP] || null,
                        },
                        newValues: {
                            [FIELDS.GROUP]: groupId,
                        },
                    })),
                },
                {
                    type: CHANGES.ORDER,
                    prevOrder: getIds(allPageElements),
                    newOrder: newOrder,
                },
            ]);
            // 3. assign the group and update the order
            groupElements.forEach(element => {
                element[FIELDS.GROUP] = groupId;
            });
            setElementsOrder(editor, newOrder);
        },

        // @description ungroup the groups of the provided elements
        // note: groups are always ungrouped completely, so the elements of a group stay consecutive
        ungroupElements: (elements: EditorElement[]) => {
            const groups = getGroups(elements);
            const elementsToUpdate = editor.getElements().filter(element => {
                return !!element.group && groups.has(element.group);
            });
            if (elementsToUpdate.length > 0) {
                editor.updateElements(elementsToUpdate, [FIELDS.GROUP], [null], false);
            }
            if (editor.page.activeGroup && groups.has(editor.page.activeGroup)) {
                editor.page.activeGroup = null;
            }
        },

        // @description get the elements that are selected together with the provided element:
        // all the elements of its group, or only the element if it is not grouped or it is in the active group
        getGroupElements: (element: EditorElement): EditorElement[] => {
            if (!element.group || element.group === editor.page.activeGroup) {
                return [element];
            }
            return editor.getElements().filter(el => el.group === element.group);
        },

        // @description start editing the provided group: its elements can be selected individually
        enterGroup: (group: string) => {
            editor.clearSelection();
            editor.page.activeGroup = group;
        },

        // @description stop editing the active group
        // note: if an element of the group is selected, the full group is selected
        exitGroup: () => {
            if (editor.page.activeGroup) {
                editor.page.activeGroup = null;
                selectGroups(editor);
            }
        },

        //
        // Create new elements
        //

        // @description add a new text element into editor
        addTextElement: (text: string, tx: number | null = null, ty: number | null = null): Promise<EditorElement> => {
            editor.setCurrentTool(TOOLS.SELECT);
            const x = tx ?? ((-1) * editor.page.translateX + editor.width / 2);
            const y = ty ?? ((-1) * editor.page.translateY + editor.height / 2);
            const element = createElement(ELEMENTS.TEXT);
            const elementConfig = getElementConfig(element);
            // we need to assign initial text values to this element
            Object.assign(element, {
                ...(elementConfig?.initialize?.(editor.defaults) || {}),
                text: text,
                selected: true,
                [FIELDS.GROUP]: null,
            });
            // the text grows with its content, but long texts are wrapped
            Object.assign(element, { x1: x, y1: y, x2: x, y2: y });
            updateTextElementSize(element, [0, 0]);
            if (element.x2 - element.x1 > TEXT_BOX_MIN_WIDTH) {
                Object.assign(element, { [FIELDS.AUTO_WIDTH]: false, x2: element.x1 + TEXT_BOX_MIN_WIDTH });
                updateTextElementSize(element, [0, 0]);
            }
            // center the text in the provided position
            const [width, height] = [element.x2 - element.x1, element.y2 - element.y1];
            Object.assign(element, {
                x1: x - width / 2,
                y1: y - height / 2,
                x2: x + width / 2,
                y2: y + height / 2,
            });
            editor.addElements([element]);
            return Promise.resolve(element);
        },

        // @description adds a new image into the editor as an element
        addImageElement: (image: string, tx: number | null = null, ty: number | null = null): Promise<EditorElement> => {
            editor.setCurrentTool(TOOLS.SELECT);
            return loadImage(image).then((img: any) => {
                const x = tx ?? ((-1) * editor.page.translateX + editor.width / 2);
                const y = ty ?? ((-1) * editor.page.translateY + editor.height / 2);
                const element = createElement(ELEMENTS.IMAGE);
                const elementConfig = getElementConfig(element);
                Object.assign(element, {
                    ...(elementConfig?.initialize?.(editor.defaults) || {}),
                    assetId: editor.addAsset(image),
                    x1: Math.floor((x - img.width / 2)),
                    y1: Math.floor((y - img.height / 2)),
                    x2: Math.ceil((x + img.width / 2)),
                    y2: Math.ceil((y + img.height / 2)),
                    selected: true,
                    [FIELDS.GROUP]: null,
                });
                editor.addElements([element]);
                return element;
            });
        },

        // @description adds a new bookmark element
        addBookmarkElement: (src: string, tx: number | null = null, ty: number | null = null): Promise<EditorElement> => {
            editor.setCurrentTool(TOOLS.SELECT);
            const element = createElement(ELEMENTS.BOOKMARK);
            const elementConfig = getElementConfig(element);
            Object.assign(element, {
                ...(elementConfig?.initialize?.(editor.defaults) || {}),
                [FIELDS.URL]: src,
                x1: tx ?? ((-1) * editor.page.translateX + editor.width / 2),
                y1: ty ?? ((-1) * editor.page.translateY + editor.height / 2),
                selected: true,
                [FIELDS.GROUP]: null,
            });
            elementConfig?.onCreateEnd?.(element);
            editor.addElements([element]);
            return Promise.resolve(element);
        },

        //
        // Selection api
        //

        // @description clear current selection
        clearSelection: () => {
            editor.getElements().forEach(element => element.selected = false);
        },

        // @description get selected elements in current page
        getSelection: (): EditorElement[] => {
            return editor.getElements().filter(element => element.selected);
        },

        // @description set selected elements by elements ids
        // note: the active group is exited if any of the elements is not part of it
        setSelection: (elements: (EditorElement | string)[] | EditorElement | string) => {
            const selectedElements = new Set([elements].flat().map((el: any) => el.id || el));
            const allPageElements = editor.getElements();
            const activeGroup = editor.page.activeGroup;
            if (activeGroup && allPageElements.some(el => selectedElements.has(el.id) && el.group !== activeGroup)) {
                editor.page.activeGroup = null;
            }
            // 1. set selected elements based on the provided ids
            allPageElements.forEach(element => {
                element.editing = false;
                element.selected = selectedElements.has(element.id);
            });
            // 2. select all the elements of the groups
            selectGroups(editor);
        },

        // @description set selected elements using a selection area
        setSelectionArea: (selection: { x1: number; y1: number; x2: number; y2: number }) => {
            // 1. select the elements using the selection area
            editor.getElements().forEach(element => {
                element.editing = false;
                element.selected = false;
                if (!element.locked) {
                    // note: we use the rectangle that contains the element with its rotation
                    const [[x1, y1], [x2, y2]] = getBoundingRectangle(getBoxCorners(element));
                    if (x1 < selection.x2 && selection.x1 < x2) {
                        if (y1 < selection.y2 && selection.y1 < y2) {
                            element.selected = true;
                        }
                    }
                }
            });
            // 2. select all the elements of the groups
            selectGroups(editor);
        },

        //
        // History API
        //

        // @description get current history
        getHistory: (): HistoryEntry[] => {
            return editor.page.history;
        },

        // @description clear history
        clearHistory: () => {
            editor.page.history = [];
            editor.page.historyIndex = 0;
        },

        // @description adds a new history item
        addHistory: (entry: HistoryEntry) => {
            // 1. check the current history index
            if (editor.page.historyIndex > 0) {
                editor.page.history = editor.page.history.slice(editor.page.historyIndex);
                editor.page.historyIndex = 0;
            }
            // 2. check for updating the same elements and the same keys
            const change = entry as ElementsChange;
            if (change.ids && editor.page.history.length > 0) {
                const last = editor.page.history[0] as ElementsChange;
                if (last.ids === change.ids && last.keys === change.keys) {
                    return last.elements.forEach((element, index) => {
                        // note: we are using the keys defined in the newValues object instead of using
                        // the keys defined in entry.keys
                        Object.keys(change.elements[index].newValues || {}).forEach(key => {
                            (element.newValues as Record<string, any>)[key] = change.elements[index].newValues?.[key];
                        });
                    });
                }
            }
            // register new history entry
            editor.page.history.unshift(entry);
        },

        // @description perform an undo change to the editor
        // note: the changes of an entry are undone in the same order, so an order change
        // always restores the position of the elements restored by a previous change
        undo: () => {
            if (editor.page.historyIndex < editor.page.history.length) {
                [editor.page.history[editor.page.historyIndex]].flat().forEach(change => {
                    applyHistoryChange(editor, change, true);
                });
                // reset selection
                editor.getElements().forEach(el => {
                    el.selected = false;
                    el.editing = false;
                });
                editor.page.historyIndex = editor.page.historyIndex + 1;
            }
        },

        // @description perform a redo action to the editor
        redo: () => {
            if (editor.page.historyIndex > 0 && editor.page.history.length > 0) {
                editor.page.historyIndex = editor.page.historyIndex - 1;
                [editor.page.history[editor.page.historyIndex]].flat().forEach(change => {
                    applyHistoryChange(editor, change, false);
                });
                // reset selection
                editor.getElements().forEach(element => {
                    element.selected = false;
                    element.editing = false;
                });
            }
        },

        // @description check if undo action is enabled
        canUndo: (): boolean => {
            return !(editor.page.historyIndex >= editor.page.history.length);
        },

        // @description check if redo action is enabled
        canRedo: (): boolean => {
            return !(editor.page.historyIndex === 0 || editor.page.history.length < 1);
        },

        //
        // Zoom API
        //

        // @description get current zoom
        getZoom: (): number => editor.page.zoom,

        // @description set current zoom
        setZoom: (value: number | string = ZOOM_DEFAULT) => {
            const newZoom = Math.round(parseZoomValue(Number(value)) * 10) / 10;
            const { translateX, translateY } = getTranslateCoordinatesForNewZoom(newZoom, editor.width, editor.height, {
                translateX: editor.page.translateX,
                translateY: editor.page.translateY,
                zoom: editor.page.zoom,
            });
            // update editor values
            editor.page.zoom = newZoom;
            editor.page.translateX = translateX;
            editor.page.translateY = translateY;
        },

        // @description reset zoom to the default value
        resetZoom: () => editor.setZoom(ZOOM_DEFAULT),

        // @description fit zoom to the provided selection
        fitZoomToSelection: (elements: EditorElement[] = []) => {
            const selection = elements.length > 0 ? elements : editor.getElements();
            if (selection.length > 0) {
                const { zoom, translateX, translateY } = getZoomToFitElements(selection, editor.width, editor.height);
                editor.page.zoom = zoom;
                editor.page.translateX = translateX;
                editor.page.translateY = translateY;
            }
        },

        //
        // Editor size api
        //

        // @description set editor size
        setSize: (newWidth: number = 0, newHeight: number = 0) => {
            editor.width = +newWidth;
            editor.height = +newHeight;
        },

        //
        // Tools api
        //

        // @description get the current tool
        getCurrentTool: (): EditorTool | null => {
            return editor.activeTool;
        },

        // @description change the active tool or sub-state
        setCurrentTool: (id: string, info: any = {}) => {
            const [toolId, ...path] = id.split(".");
            // 1. find the tool in the list of tools
            const tool = editor.tools.find(tool => tool.id === toolId);
            if (!tool) {
                return console.error(`Tool ${toolId} not found`);
            }
            // 2. call onExit if needed
            if (!editor.activeTool || editor.activeTool.id !== tool.id) {
                editor.activeTool?.onExit?.();
                editor.activeTool = tool;
            }
            // 3. call onEnter in the new tool
            editor.activeTool?.onEnter?.(info);
            // 4. handle sub-state transition if path is provided
            if (path.length > 0) {
                editor.activeTool?.transition?.(path.join("."), info);
            }
            editor.update();
        },

        // @description return true/false if tool is locked
        getToolLocked: (): boolean => {
            return !!editor.toolLocked;
        },

        // @description set the tool locked state
        setToolLocked: (locked: boolean = false) => {
            editor.toolLocked = !!locked;
            editor.update();
        },

        //
        // Clipboard api
        //

        // @description copy current selection to clipboard
        copyElementsToClipboard: (elements: EditorElement[]) => {
            const data = editor.exportElements(elements);
            return copyTextToClipboard(`${CLIPBOARD_KEY}${JSON.stringify(data)}`);
        },

        // @description copy current selection to clipboard and remove selection
        cutElementsToClipboard: (elements: EditorElement[]) => {
            return editor.copyElementsToClipboard(elements).then(() => {
                return editor.removeElements(elements);
            });
        },

        // @description get data from clipboard and add it to the editor
        pasteElementsFromClipboard: (event: any = null, point?: { x: number; y: number }) => {
            const x = point ? (point.x - editor.page.translateX) / editor.page.zoom : null;
            const y = point ? (point.y - editor.page.translateY) / editor.page.zoom : null;
            return getClipboardContents(event).then((items: any[]) => {
                for (let i = 0; i < items?.length; i++) {
                    const item = items[i];
                    // check for image data (image/png, image/jpg)
                    if (item.types.includes("image/png") || item.types.includes("image/jpeg")) {
                        const imageType = item.types.includes("image/png") ? "image/png" : "image/jpeg";
                        return item.getType(imageType)
                            .then((blob: Blob) => blobToDataUrl(blob))
                            .then((image: string) => {
                                return editor.addImageElement(image, x, y);
                            });
                    }
                    // check for text data
                    else if (item.types.includes("text/plain")) {
                        return item.getType("text/plain")
                            .then((blob: Blob) => blob.text())
                            .then((content: string) => {
                                return parseTextDataToEditor(editor, content, x, y);
                            });
                    }
                }
            });
        },

        //
        // Snaps API
        //

        // @description get active snaps
        getSnaps: () => {
            return editor.snaps || [];
        },

        // @description set active snaps
        setSnaps: (snaps: any[] = []) => {
            editor.snaps = snaps;
        },
    });

    return editor;
};

// @description convert a region into editor coordinates
export const convertRegionToEditorCoordinates = (editor: Editor, region: { x1: number; y1: number; x2: number; y2: number }) => {
    return {
        x1: (region.x1 - editor.page.translateX) / editor.page.zoom,
        y1: (region.y1 - editor.page.translateY) / editor.page.zoom,
        x2: (region.x2 - editor.page.translateX) / editor.page.zoom,
        y2: (region.y2 - editor.page.translateY) / editor.page.zoom,
    };
};

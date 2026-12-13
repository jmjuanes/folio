import { jest } from "@jest/globals";

// elements that are allowed to update only some values (see isValueAllowed)
let lastElementId = 0;
jest.unstable_mockModule("../elements.ts", () => ({
    getElementConfig: (element: any) => element?.type === "restricted" ? { isValueAllowed: (key: string, value: any) => value !== "forbidden" } : null,
    createElement: (type: string) => ({
        id: "new" + (lastElementId++),
        type: type,
        x1: 0,
        y1: 0,
        x2: 0,
        y2: 0,
    }),
    getElementsBoundingRectangle: jest.fn(() => {
        return [ [0, 0], [100, 100] ];
    }),
    // each character of the text is measured as 20px width, and each line as 20px height
    // (see updateTextElementSize in elements.ts)
    updateTextElementSize: jest.fn((element: any) => {
        const width = element.autoWidth !== false ? (element.text || "").length * 20 : element.x2 - element.x1;
        const lines = element.autoWidth !== false ? 1 : Math.ceil((element.text || "").length * 20 / width);
        Object.assign(element, { textWidth: width, textHeight: lines * 20, x2: element.x1 + width, y2: element.y1 + lines * 20 });
    }),
    getElementDisplayName: jest.fn((element: any) => element?.type === "note" ? "Note" : ""),
    generateElementId: jest.fn(() => "el::" + Math.random()),
    getElementNormalizedPosition: (element: any) => ({
        x1: Math.min(element.x1, element.x2),
        x2: Math.max(element.x1, element.x2),
        y1: Math.min(element.y1, element.y2),
        y2: Math.max(element.y1, element.y2),
    }),
}));
const clipboard = { content: "" };
jest.unstable_mockModule("../utils/clipboard.js", () => ({
    copyTextToClipboard: jest.fn((text: string) => {
        clipboard.content = text;
        return Promise.resolve(true);
    }),
    getClipboardContents: jest.fn(() => Promise.resolve([{
        types: ["text/plain"],
        getType: () => Promise.resolve({ text: () => Promise.resolve(clipboard.content) }),
    }])),
}));
jest.unstable_mockModule("../utils/image.js", () => ({
    loadImage: jest.fn(() => Promise.resolve({ width: 200, height: 100 })),
}));
jest.unstable_mockModule("../export.ts", () => ({
    exportToDataURL: jest.fn(),
}));
jest.unstable_mockModule("../migrate.ts", () => ({
    migrateElements: jest.fn(),
}));
jest.unstable_mockModule("../zoom.ts", () => ({
    getZoomToFitElements: jest.fn(),
    getTranslateCoordinatesForNewZoom: jest.fn(),
    parseZoomValue: jest.fn(),
}));
jest.unstable_mockModule("browser-fs-access", () => ({
    fileOpen: jest.fn(),
    fileSave: jest.fn(),
}));
let lastId = 0;
jest.unstable_mockModule("uid/secure", () => ({
    uid: () => "id" + (lastId++),
}));

const { createEditor, getDefaults, convertRegionToEditorCoordinates } = await import("../editor.ts");
const zoom: any = await import("../zoom.ts");
const { CHANGES, FIELDS, TOOLS, ZOOM_DEFAULT, PASTE_OFFSET, TEXT_BOX_MIN_WIDTH } = await import("../../constants.ts");

describe("editor", () => {
    let editor: any = null;

    beforeEach(() => {
        editor = createEditor({});
        editor.update = jest.fn();
    });

    describe("initialization", () => {
        it("should return an empty editor", () => {
            expect(editor.getElements()).toHaveLength(0);
            expect(editor.page.history).toHaveLength(0);
        });
    });

    // get the ids of the elements of the current page, in their order
    const getIds = () => editor.getElements().map((el: any) => el.id);

    describe("layers", () => {
        beforeEach(() => {
            editor.elements = [
                {id: "el0", selected: false, page: editor.page.id},
                {id: "el1", selected: false, page: editor.page.id},
                {id: "el2", selected: false, page: editor.page.id},
                {id: "el3", selected: false, page: editor.page.id},
            ];
        });

        it("should bring a single element forward", () => {
            editor.bringElementsForward([editor.getElements()[1]]);
            expect(getIds()).toEqual(["el0", "el2", "el1", "el3"]);
        });

        it("should bring a selection forward", () => {
            editor.bringElementsForward([editor.getElements()[1], editor.getElements()[2]]);
            expect(getIds()).toEqual(["el0", "el3", "el1", "el2"]);
        });

        it("should bring a non-consecutive selection forward", () => {
            editor.bringElementsForward([editor.getElements()[0], editor.getElements()[2]]);
            expect(getIds()).toEqual(["el1", "el0", "el3", "el2"]);
        });

        it("should keep order when all selected elements are already in front", () => {
            editor.bringElementsForward([editor.getElements()[2], editor.getElements()[3]]);
            expect(getIds()).toEqual(["el0", "el1", "el2", "el3"]);
            expect(editor.page.history).toHaveLength(0);
        });

        it("should send a single element backward", () => {
            editor.sendElementsBackward([editor.getElements()[2]]);
            expect(getIds()).toEqual(["el0", "el2", "el1", "el3"]);
        });

        it("should send a selection backward", () => {
            editor.sendElementsBackward([editor.getElements()[1], editor.getElements()[2]]);
            expect(getIds()).toEqual(["el1", "el2", "el0", "el3"]);
        });

        it("should send a non-consecutive selection backward", () => {
            editor.sendElementsBackward([editor.getElements()[1], editor.getElements()[3]]);
            expect(getIds()).toEqual(["el1", "el0", "el3", "el2"]);
        });

        it("should keep order when all selected elements are already in back", () => {
            editor.sendElementsBackward([editor.getElements()[0], editor.getElements()[1]]);
            expect(getIds()).toEqual(["el0", "el1", "el2", "el3"]);
            expect(editor.page.history).toHaveLength(0);
        });

        it("should bring a single element to front", () => {
            editor.bringElementsToFront([editor.getElements()[1]]);
            expect(getIds()).toEqual(["el0", "el2", "el3", "el1"]);
        });

        it("should bring a non-consecutive selection to front", () => {
            editor.bringElementsToFront([editor.getElements()[0], editor.getElements()[2]]);
            expect(getIds()).toEqual(["el1", "el3", "el0", "el2"]);
        });

        it("should send a single element to back", () => {
            editor.sendElementsToBack([editor.getElements()[2]]);
            expect(getIds()).toEqual(["el2", "el0", "el1", "el3"]);
        });

        it("should keep current order when bring all elements to front", () => {
            editor.bringElementsToFront([...editor.getElements()]);
            expect(getIds()).toEqual(["el0", "el1", "el2", "el3"]);
        });

        it("should keep current order when send all elements to back", () => {
            editor.sendElementsToBack([...editor.getElements()]);
            expect(getIds()).toEqual(["el0", "el1", "el2", "el3"]);
        });

        it("should not move elements of other pages", () => {
            editor.elements.splice(1, 0, {id: "other", page: "otherPage"});
            editor.bringElementsToFront([editor.getElements()[0]]);
            expect(getIds()).toEqual(["el1", "el2", "el3", "el0"]);
            expect(editor.elements[1].id).toEqual("other");
        });

        it("should undo and redo order changes", () => {
            editor.bringElementsForward([editor.getElements()[1]]);
            editor.sendElementsToBack([editor.getElements()[3]]);
            expect(getIds()).toEqual(["el3", "el0", "el2", "el1"]);
            editor.undo();
            expect(getIds()).toEqual(["el0", "el2", "el1", "el3"]);
            editor.undo();
            expect(getIds()).toEqual(["el0", "el1", "el2", "el3"]);
            editor.redo();
            editor.redo();
            expect(getIds()).toEqual(["el3", "el0", "el2", "el1"]);
        });
    });

    describe("history", () => {
        beforeEach(() => {
            editor.elements = [
                {id: "el0", group: null, page: editor.page.id},
                {id: "el1", group: null, page: editor.page.id},
                {id: "el2", group: null, page: editor.page.id},
                {id: "el3", group: null, page: editor.page.id},
            ];
        });

        it("should restore removed elements in their position", () => {
            editor.removeElements([editor.getElements()[0], editor.getElements()[2]]);
            expect(getIds()).toEqual(["el1", "el3"]);
            editor.undo();
            expect(getIds()).toEqual(["el0", "el1", "el2", "el3"]);
            editor.redo();
            expect(getIds()).toEqual(["el1", "el3"]);
        });

        it("should restore the group of the elements when undoing a remove", () => {
            editor.groupElements([editor.getElements()[1], editor.getElements()[2]]);
            const group = editor.getElements()[1].group;
            editor.removeElements([editor.getElements()[1]]);
            expect(editor.getElement("el2").group).toBe(null);
            editor.undo();
            expect(getIds()).toEqual(["el0", "el1", "el2", "el3"]);
            expect(editor.getElement("el1").group).toEqual(group);
            expect(editor.getElement("el2").group).toEqual(group);
        });

        it("should undo and redo groups", () => {
            editor.groupElements([editor.getElements()[0], editor.getElements()[2]]);
            expect(getIds()).toEqual(["el1", "el0", "el2", "el3"]);
            editor.undo();
            expect(getIds()).toEqual(["el0", "el1", "el2", "el3"]);
            expect(editor.getElements().every((el: any) => el.group === null)).toBe(true);
            editor.redo();
            expect(getIds()).toEqual(["el1", "el0", "el2", "el3"]);
            expect(editor.getElement("el0").group).not.toBe(null);
            expect(editor.getElement("el0").group).toEqual(editor.getElement("el2").group);
        });

        it("should add new elements at the end and remove them when undoing", () => {
            editor.addElements([{id: "el4"}]);
            expect(getIds()).toEqual(["el0", "el1", "el2", "el3", "el4"]);
            editor.undo();
            expect(getIds()).toEqual(["el0", "el1", "el2", "el3"]);
            editor.redo();
            expect(getIds()).toEqual(["el0", "el1", "el2", "el3", "el4"]);
        });

        it("should insert imported elements after the active group", () => {
            editor.groupElements([editor.getElements()[1], editor.getElements()[2]]);
            editor.page.activeGroup = editor.getElements()[1].group;
            editor.importElements([{id: "new", x1: 0, y1: 0, x2: 10, y2: 10}]);
            const newId = editor.getElements()[3].id;
            expect(getIds()).toEqual(["el0", "el1", "el2", newId, "el3"]);
            expect(editor.getElements()[3].group).toEqual(editor.page.activeGroup);
            editor.undo();
            expect(getIds()).toEqual(["el0", "el1", "el2", "el3"]);
            editor.redo();
            expect(getIds()).toEqual(["el0", "el1", "el2", newId, "el3"]);
        });

        it("should drop the redo changes when a new change is added", () => {
            editor.bringElementsToFront([editor.getElements()[0]]);
            editor.undo();
            editor.sendElementsToBack([editor.getElements()[3]]);
            expect(editor.page.history).toHaveLength(1);
            expect(editor.canRedo()).toBe(false);
            expect(getIds()).toEqual(["el3", "el0", "el1", "el2"]);
        });
    });

    describe("groups", () => {
        beforeEach(() => {
            editor.elements = [
                {id: "el0", group: null, page: editor.page.id},
                {id: "el1", group: null, page: editor.page.id},
                {id: "el2", group: null, page: editor.page.id},
                {id: "el3", group: null, page: editor.page.id},
                {id: "el4", group: null, page: editor.page.id},
            ];
        });

        it("should generate a group with the provided elements", () => {
            editor.groupElements([editor.getElements()[1], editor.getElements()[2]]);

            expect(editor.getElements()[1].group).not.toBe(null);
            expect(editor.getElements()[2].group).not.toBe(null);
        });

        it("should change order of grouped elements to make them consecutive", () => {
            editor.groupElements([editor.getElements()[1], editor.getElements()[3]]);

            expect(getIds()).toEqual(["el0", "el2", "el1", "el3", "el4"]);

            editor.groupElements([editor.getElements()[1], editor.getElements()[4]]);

            expect(getIds()).toEqual(["el0", "el1", "el3", "el2", "el4"]);
        });

        it("should move the whole group backward", () => {
            const expectedOrder = ["el1", "el2", "el0", "el3", "el4"];
            editor.groupElements([editor.getElements()[1], editor.getElements()[2]]);
            editor.sendElementsBackward([editor.getElements()[1], editor.getElements()[2]]);

            expect(getIds()).toEqual(expectedOrder);
        });

        it("should move the whole group forward", () => {
            const expectedOrder = ["el0", "el3", "el1", "el2", "el4"];
            editor.groupElements([editor.getElements()[1], editor.getElements()[2]]);
            editor.bringElementsForward([editor.getElements()[1], editor.getElements()[2]]);

            expect(getIds()).toEqual(expectedOrder);
        });

        it("should maintain all elements order in group consecutive when moving an element forward", () => {
            const expectedOrder = ["el1", "el2", "el0", "el3", "el4"];
            editor.groupElements([editor.getElements()[1], editor.getElements()[2]]);
            editor.bringElementsForward([editor.getElements()[0]]);

            expect(getIds()).toEqual(expectedOrder);
        });

        it("should maintain all elements order in group consecutive when moving an element backward", () => {
            const expectedOrder = ["el0", "el3", "el1", "el2", "el4"];
            editor.groupElements([editor.getElements()[1], editor.getElements()[2]]);
            editor.sendElementsBackward([editor.getElements()[3]]);

            expect(getIds()).toEqual(expectedOrder);
        });

        it("should move the whole group when moving it forward and the next element is another group", () => {
            const expectedOrder = ["el2", "el3", "el0", "el1", "el4"];
            editor.groupElements([editor.getElements()[0], editor.getElements()[1]]);
            editor.groupElements([editor.getElements()[2], editor.getElements()[3]]);
            editor.bringElementsForward([editor.getElements()[0], editor.getElements()[1]]);

            expect(getIds()).toEqual(expectedOrder);
        });

        it("should move the whole group when moving it backward and the prev element is another group", () => {
            const expectedOrder = ["el2", "el3", "el0", "el1", "el4"];
            editor.groupElements([editor.getElements()[0], editor.getElements()[1]]);
            editor.groupElements([editor.getElements()[2], editor.getElements()[3]]);
            editor.sendElementsBackward([editor.getElements()[2], editor.getElements()[3]]);

            expect(getIds()).toEqual(expectedOrder);
        });

        it("should move the whole group when moving it to front and the next element is another group", () => {
            const expectedOrder = ["el2", "el3", "el4", "el0", "el1"];
            editor.groupElements([editor.getElements()[0], editor.getElements()[1]]);
            editor.groupElements([editor.getElements()[3], editor.getElements()[4]]);
            editor.bringElementsToFront([editor.getElements()[0], editor.getElements()[1]]);

            expect(getIds()).toEqual(expectedOrder);
        });

        it("should move the whole group when moving it to back and the prev element is another group", () => {
            const expectedOrder = ["el3", "el4", "el0", "el1", "el2"];
            editor.groupElements([editor.getElements()[0], editor.getElements()[1]]);
            editor.groupElements([editor.getElements()[3], editor.getElements()[4]]);
            editor.sendElementsToBack([editor.getElements()[3], editor.getElements()[4]]);

            expect(getIds()).toEqual(expectedOrder);
        });

        it("should bring an element forward inside the group", () => {
            const expectedOrder = ["el0", "el2", "el1", "el3", "el4"];
            editor.groupElements([editor.getElements()[1], editor.getElements()[2]]);
            editor.page.activeGroup = editor.getElements()[1].group;
            editor.bringElementsForward([editor.getElements()[1]]);

            expect(getIds()).toEqual(expectedOrder);
        });

        it("should send an element backward inside the group", () => {
            const expectedOrder = ["el0", "el2", "el1", "el3", "el4"];
            editor.groupElements([editor.getElements()[1], editor.getElements()[2]]);
            editor.page.activeGroup = editor.getElements()[1].group;
            editor.sendElementsBackward([editor.getElements()[2]]);

            expect(getIds()).toEqual(expectedOrder);
        });

        it("should bring an element forward and send it to the prev order inside the group", () => {
            const expectedOrder = ["el0", "el1", "el2", "el3", "el4"];
            const element = editor.getElements()[2];
            editor.groupElements([editor.getElements()[1], editor.getElements()[2], editor.getElements()[3]]);
            editor.page.activeGroup = editor.getElements()[1].group;
            editor.bringElementsForward([element]);
            editor.sendElementsBackward([element]);

            expect(getIds()).toEqual(expectedOrder);
        });

        it("should keep order when all elements inside the group are already in the front", () => {
            const expectedOrder = ["el0", "el1", "el2", "el3", "el4"];
            editor.groupElements([editor.getElements()[1], editor.getElements()[2]]);
            editor.page.activeGroup = editor.getElements()[1].group;
            editor.bringElementsForward([editor.getElements()[2]]);

            expect(getIds()).toEqual(expectedOrder);
        });

        it("should keep order when all elements inside the group are already in the back", () => {
            const expectedOrder = ["el0", "el1", "el2", "el3", "el4"];
            editor.groupElements([editor.getElements()[1], editor.getElements()[2]]);
            editor.page.activeGroup = editor.getElements()[1].group;
            editor.sendElementsBackward([editor.getElements()[1]]);

            expect(getIds()).toEqual(expectedOrder);
        });

        it("should move elements to front inside the active group", () => {
            const expectedOrder = ["el0", "el2", "el3", "el1", "el4"];
            editor.groupElements([editor.getElements()[1], editor.getElements()[2], editor.getElements()[3]]);
            editor.page.activeGroup = editor.getElements()[1].group;
            editor.bringElementsToFront([editor.getElements()[1]]);

            expect(getIds()).toEqual(expectedOrder);
        });

        it("should keep order when elements in group are already in the front", () => {
            const expectedOrder = ["el0", "el1", "el2", "el3", "el4"];
            editor.groupElements([editor.getElements()[1], editor.getElements()[2], editor.getElements()[3]]);
            editor.page.activeGroup = editor.getElements()[1].group;
            editor.bringElementsToFront([editor.getElements()[2], editor.getElements()[3]]);

            expect(getIds()).toEqual(expectedOrder);
        });

        it("should move elements to back inside the active group", () => {
            const expectedOrder = ["el0", "el3", "el1", "el2", "el4"];
            editor.groupElements([editor.getElements()[1], editor.getElements()[2], editor.getElements()[3]]);
            editor.page.activeGroup = editor.getElements()[1].group;
            editor.sendElementsToBack([editor.getElements()[3]]);

            expect(getIds()).toEqual(expectedOrder);
        });

        it("should keep order when elements in group are already in the back", () => {
            const expectedOrder = ["el0", "el1", "el2", "el3", "el4"];
            editor.groupElements([editor.getElements()[1], editor.getElements()[2], editor.getElements()[3]]);
            editor.page.activeGroup = editor.getElements()[1].group;
            editor.sendElementsToBack([editor.getElements()[1], editor.getElements()[2]]);

            expect(getIds()).toEqual(expectedOrder);
        });

        it("should keep groups when duplicating elements", () => {
            const prevElementsLength = editor.elements.length;
            editor.groupElements([editor.getElements()[1], editor.getElements()[2]]);
            editor.duplicateElements([editor.getElements()[1], editor.getElements()[2]]);

            expect(editor.elements.length).toEqual(prevElementsLength + 2);
            expect(editor.elements[prevElementsLength].group).toEqual(editor.elements[prevElementsLength + 1].group);
        });

        it("should keep group when duplicating an element inside a group", () => {
            const prevElementsLength = editor.elements.length;
            editor.groupElements([editor.getElements()[1], editor.getElements()[2]]);
            editor.page.activeGroup = editor.getElements()[1].group;
            editor.duplicateElements([editor.getElements()[1]]);

            expect(editor.elements.length).toEqual(prevElementsLength + 1);
            expect(editor.getElements()[2].group).toEqual(editor.getElements()[1].group);
            expect(editor.getElements()[3].group).toEqual(editor.getElements()[1].group);
        });

        it("should include all the elements of the groups of the provided elements", () => {
            editor.groupElements([editor.getElements()[0], editor.getElements()[1]]);
            editor.groupElements([editor.getElements()[1], editor.getElements()[3]]);
            const group = editor.getElement("el0").group;
            expect(getIds()).toEqual(["el2", "el0", "el1", "el3", "el4"]);
            expect(editor.getElement("el1").group).toEqual(group);
            expect(editor.getElement("el3").group).toEqual(group);
        });

        it("should check if the elements can be grouped", () => {
            const [el0, el1, el2] = editor.getElements();
            expect(editor.canGroupElements([el0])).toBe(false);
            expect(editor.canGroupElements([el0, el1])).toBe(true);
            editor.groupElements([el0, el1]);
            expect(editor.canGroupElements([el0, el1])).toBe(false);
            expect(editor.canGroupElements([el0, el1, el2])).toBe(true);
            editor.enterGroup(el0.group);
            expect(editor.canGroupElements([el0, el2])).toBe(false);
        });

        it("should not group elements while a group is being edited", () => {
            editor.groupElements([editor.getElements()[0], editor.getElements()[1], editor.getElements()[2]]);
            const group = editor.getElement("el0").group;
            editor.enterGroup(group);
            editor.groupElements([editor.getElement("el0"), editor.getElement("el1")]);
            expect(editor.getElement("el0").group).toEqual(group);
            expect(editor.getElement("el2").group).toEqual(group);
            expect(editor.page.history).toHaveLength(1);
        });

        it("should not group elements that are already in the same group", () => {
            editor.groupElements([editor.getElements()[0], editor.getElements()[1]]);
            const group = editor.getElement("el0").group;
            editor.groupElements([editor.getElement("el0"), editor.getElement("el1")]);
            expect(editor.getElement("el0").group).toEqual(group);
            expect(editor.page.history).toHaveLength(1);
        });

        it("should ungroup the full group of the provided elements", () => {
            editor.groupElements([editor.getElements()[1], editor.getElements()[2], editor.getElements()[3]]);
            editor.ungroupElements([editor.getElement("el2")]);
            expect(editor.getElements().every((el: any) => el.group === null)).toBe(true);
            editor.undo();
            expect(editor.getElement("el1").group).not.toBe(null);
            expect(editor.getElement("el3").group).toEqual(editor.getElement("el1").group);
        });

        it("should exit the active group when ungrouping it", () => {
            editor.groupElements([editor.getElements()[1], editor.getElements()[2]]);
            editor.enterGroup(editor.getElement("el1").group);
            editor.ungroupElements([editor.getElement("el1")]);
            expect(editor.page.activeGroup).toBe(null);
            expect(editor.getElement("el2").group).toBe(null);
        });

        it("should remove the group when only one element is left after removing elements", () => {
            editor.groupElements([editor.getElements()[1], editor.getElements()[2]]);
            editor.enterGroup(editor.getElement("el1").group);
            editor.removeElements([editor.getElement("el1")]);
            expect(editor.getElement("el2").group).toBe(null);
            expect(editor.page.activeGroup).toBe(null);
        });

        it("should keep the group when more than one element is left after removing elements", () => {
            editor.groupElements([editor.getElements()[1], editor.getElements()[2], editor.getElements()[3]]);
            const group = editor.getElement("el1").group;
            editor.enterGroup(group);
            editor.removeElements([editor.getElement("el1")]);
            expect(editor.getElement("el2").group).toEqual(group);
            expect(editor.getElement("el3").group).toEqual(group);
            expect(editor.page.activeGroup).toEqual(group);
        });

        it("should not keep the group of a single imported element", () => {
            editor.groupElements([editor.getElements()[1], editor.getElements()[2]]);
            const group = editor.getElement("el1").group;
            editor.importElements([{id: "new", group: group, x1: 0, y1: 0, x2: 10, y2: 10}]);
            const element = editor.getElements()[5];
            expect(element.group).toBe(null);
        });

        it("should generate new groups for the imported elements", () => {
            editor.importElements([
                {id: "a", group: "g1", x1: 0, y1: 0, x2: 10, y2: 10},
                {id: "b", group: "g1", x1: 0, y1: 0, x2: 10, y2: 10},
                {id: "c", group: "g2", x1: 0, y1: 0, x2: 10, y2: 10},
            ]);
            const [a, b, c] = editor.getElements().slice(5);
            expect(a.group).not.toBe(null);
            expect(a.group).not.toBe("g1");
            expect(b.group).toEqual(a.group);
            expect(c.group).toBe(null);
        });

        it("should assign the provided group only when importing more than one element", () => {
            editor.importElements([{id: "a", x1: 0, y1: 0, x2: 10, y2: 10}], null, null, "lib");
            expect(editor.getElements()[5].group).toBe(null);
            editor.importElements([{id: "a", x1: 0, y1: 0, x2: 10, y2: 10}, {id: "b", x1: 0, y1: 0, x2: 10, y2: 10}], null, null, "lib");
            expect(editor.getElements()[6].group).toBe("lib");
            expect(editor.getElements()[7].group).toBe("lib");
        });

        it("should return the elements that are selected together with an element", () => {
            editor.groupElements([editor.getElements()[1], editor.getElements()[2]]);
            const ids = (elements: any[]) => elements.map(el => el.id);
            expect(ids(editor.getGroupElements(editor.getElement("el0")))).toEqual(["el0"]);
            expect(ids(editor.getGroupElements(editor.getElement("el1")))).toEqual(["el1", "el2"]);
            editor.enterGroup(editor.getElement("el1").group);
            expect(ids(editor.getGroupElements(editor.getElement("el1")))).toEqual(["el1"]);
        });

        it("should enter a group clearing the selection", () => {
            editor.groupElements([editor.getElements()[1], editor.getElements()[2]]);
            editor.setSelection(["el0", "el1"]);
            editor.enterGroup(editor.getElement("el1").group);
            expect(editor.page.activeGroup).toEqual(editor.getElement("el1").group);
            expect(editor.getSelection()).toHaveLength(0);
        });

        it("should select the full group when exiting it", () => {
            editor.groupElements([editor.getElements()[1], editor.getElements()[2]]);
            editor.enterGroup(editor.getElement("el1").group);
            editor.setSelection(["el1"]);
            expect(editor.getSelection().map((el: any) => el.id)).toEqual(["el1"]);
            editor.exitGroup();
            expect(editor.page.activeGroup).toBe(null);
            expect(editor.getSelection().map((el: any) => el.id)).toEqual(["el1", "el2"]);
        });
    });

    describe("pages", () => {
        it("should allow to duplicate the provided page", () => {
            editor.page.title = "PAGE";
            expect(editor.pages).toHaveLength(1);
            editor.duplicatePage(editor.page);
            expect(editor.pages).toHaveLength(2);
            expect(editor.pages[0].id).not.toEqual(editor.pages[1].id);
            expect(editor.pages[0].title).not.toEqual(editor.pages[1].title);
        });

        it("should change active page when duplicating", () => {
            editor.page.title = "PAGE";
            expect(editor.page.title).toEqual(editor.pages[0].title);
            editor.duplicatePage(editor.page);
            expect(editor.pages).toHaveLength(2);
            expect(editor.page.title).not.toEqual(editor.pages[0].title);
        });

        it("should return the elements of the provided page", () => {
            editor.elements = [
                {id: "el0", page: editor.page.id},
                {id: "el1", page: "otherPageId"},
                {id: "el2", page: "otherPageId"},
            ];
            expect(getIds()).toEqual(["el0"]);
            expect(editor.getElements("otherPageId").map((el: any) => el.id)).toEqual(["el1", "el2"]);
        });

        describe("editor.clearPage", () => {
            it("should allow to clear content of the specified page", () => {
                editor.elements = [
                    {id: "el0", page: editor.page.id},
                    {id: "el1", page: editor.page.id},
                    {id: "el2", page: "otherPageId"},
                ];
                expect(editor.elements).toHaveLength(3);
                editor.clearPage(editor.page.id);
                expect(editor.elements).toHaveLength(1);
            });
        });
    });

    describe("defaults", () => {
        it("should initialize the defaults of the new elements", () => {
            expect(editor.getDefaults()).toEqual(getDefaults());
        });

        it("should update the defaults", () => {
            editor.setDefaults({ fillColor: "red" });
            editor.setDefaultValue("strokeColor", "blue");
            expect(editor.getDefaultValue("fillColor")).toBe("red");
            expect(editor.getDefaultValue("strokeColor")).toBe("blue");
            expect(editor.getDefaultValue("unknown", "fallback")).toBe("fallback");
        });
    });

    describe("document", () => {
        it("should load the pages, the background and the grid of a document", () => {
            editor.fromJSON({ pages: [{ id: "p1", title: "One" }, { id: "p2", title: "Two" }], background: "#000", grid: true });
            expect(editor.pages.map((page: any) => page.id)).toEqual(["p1", "p2"]);
            expect(editor.page.id).toBe("p1");
            expect(editor.background).toBe("#000");
            expect(editor.grid).toBe(true);
        });

        it("should export the pages and the elements in their order", () => {
            editor.elements = [
                {id: "el0", type: "note", page: editor.page.id},
                {id: "el1", type: "note", page: editor.page.id},
            ];
            editor.bringElementsToFront([editor.getElements()[0]]);
            const data = editor.toJSON();
            expect(data.pages).toEqual([{ id: editor.page.id, title: "Page 1" }]);
            expect(data.elements.map((el: any) => el.id)).toEqual(["el1", "el0"]);
            expect(data.elements[0]).not.toHaveProperty("order");
        });

        it("should reset the editor", () => {
            editor.elements = [{id: "el0", page: editor.page.id}];
            editor.reset();
            expect(editor.elements).toHaveLength(0);
            expect(editor.pages).toHaveLength(1);
        });
    });

    describe("pages api", () => {
        it("should add a new page and set it as active", () => {
            editor.addPage({ title: "Second" });
            expect(editor.pages).toHaveLength(2);
            expect(editor.page.title).toBe("Second");
        });

        it("should add a page in the provided position without changing the active page", () => {
            const firstPage = editor.page;
            editor.addPage({ id: "new" }, 0, false);
            expect(editor.pages[0].id).toBe("new");
            expect(editor.page).toBe(firstPage);
        });

        it("should remove a page and its elements", () => {
            editor.addPage({ id: "p2" });
            editor.elements = [{id: "el0", page: editor.pages[0].id}, {id: "el1", page: "p2"}];
            editor.removePage("p2");
            expect(editor.pages).toHaveLength(1);
            expect(editor.page.id).toBe(editor.pages[0].id);
            expect(editor.elements.map((el: any) => el.id)).toEqual(["el0"]);
        });

        it("should not remove the last page", () => {
            editor.removePage(editor.page);
            expect(editor.pages).toHaveLength(1);
        });

        it("should move a page", () => {
            editor.addPage({ id: "p2" });
            editor.addPage({ id: "p3" });
            editor.movePage("p3", 0);
            expect(editor.pages.map((page: any) => page.id).slice(0, 2)).toEqual(["p3", editor.pages[1].id]);
            expect(editor.pages[2].id).toBe("p2");
        });

        it("should duplicate the elements of the page keeping their order", () => {
            editor.elements = [
                {id: "el0", page: editor.page.id},
                {id: "el1", page: editor.page.id},
            ];
            editor.bringElementsToFront([editor.getElements()[0]]);
            editor.duplicatePage(editor.page);
            expect(editor.getElements()).toHaveLength(2);
            expect(editor.getElements().map((el: any) => el.id)).not.toContain("el0");
            expect(editor.getElements(editor.pages[0].id).map((el: any) => el.id)).toEqual(["el1", "el0"]);
        });

        it("should reset the state of the page when it is cleared", () => {
            editor.page.zoom = 2;
            editor.page.translateX = 100;
            editor.addElements([{id: "el0"}]);
            editor.clearPage(editor.page.id);
            expect(editor.page.zoom).toBe(ZOOM_DEFAULT);
            expect(editor.page.translateX).toBe(0);
            expect(editor.page.history).toHaveLength(0);
        });

        it("should reset the selection of the elements of the new active page", () => {
            editor.addPage({ id: "p2" }, null, false);
            editor.elements = [{id: "el0", page: "p2", selected: true, editing: true}];
            editor.setActivePage("p2");
            expect(editor.getActivePage().id).toBe("p2");
            expect(editor.elements[0]).toMatchObject({ selected: false, editing: false });
        });
    });

    describe("assets api", () => {
        it("should register an image only once", () => {
            const id1 = editor.addAsset("data:image/png;base64,1");
            const id2 = editor.addAsset("data:image/png;base64,1");
            const id3 = editor.addAsset("data:image/png;base64,2");
            expect(id1).toEqual(id2);
            expect(id1).not.toEqual(id3);
            expect(editor.getAsset(id1)).toEqual({ type: "image", src: "data:image/png;base64,1" });
            expect(editor.getAsset("unknown")).toBe(null);
        });
    });

    describe("elements api", () => {
        it("should add the page and the name of the new elements", () => {
            editor.addElements([{id: "el0", type: "note"}]);
            expect(editor.getElement("el0")).toMatchObject({ page: editor.page.id, name: "Note" });
            expect(editor.page.history[0].type).toBe(CHANGES.CREATE);
        });

        it("should not register a change when no elements are added or removed", () => {
            editor.addElements([]);
            editor.removeElements([]);
            expect(editor.page.history).toHaveLength(0);
        });

        it("should update the elements and the defaults", () => {
            editor.elements = [{id: "el0", page: editor.page.id, fillColor: "red"}];
            editor.updateElements([editor.elements[0]], ["fillColor"], ["blue"]);
            expect(editor.elements[0].fillColor).toBe("blue");
            expect(editor.defaults.fillColor).toBe("blue");
            editor.undo();
            expect(editor.elements[0].fillColor).toBe("red");
            editor.redo();
            expect(editor.elements[0].fillColor).toBe("blue");
        });

        it("should not update elements without the provided field or with a value that is not allowed", () => {
            editor.elements = [
                {id: "el0", page: editor.page.id},
                {id: "el1", type: "restricted", page: editor.page.id, strokeStyle: "solid"},
            ];
            editor.updateElements(editor.elements, ["strokeStyle"], ["forbidden"]);
            expect(editor.elements[0].strokeStyle).toBeUndefined();
            expect(editor.elements[1].strokeStyle).toBe("solid");
            expect(editor.page.history).toHaveLength(0);
        });

        it("should merge consecutive updates of the same elements and fields in one change", () => {
            editor.elements = [{id: "el0", page: editor.page.id, opacity: 1}];
            editor.updateElements(editor.elements, ["opacity"], [0.8]);
            editor.updateElements(editor.elements, ["opacity"], [0.5]);
            expect(editor.page.history).toHaveLength(1);
            editor.undo();
            expect(editor.elements[0].opacity).toBe(1);
        });

        it("should lock and unlock the elements", () => {
            editor.elements = [{id: "el0", page: editor.page.id, locked: false}];
            editor.lockElements(editor.elements);
            expect(editor.elements[0].locked).toBe(true);
            editor.undo();
            expect(editor.elements[0].locked).toBe(false);
            editor.redo();
            editor.unlockElements(editor.elements);
            expect(editor.elements[0].locked).toBe(false);
        });

        it("should ungroup the elements", () => {
            editor.elements = [{id: "el0", page: editor.page.id, group: null}, {id: "el1", page: editor.page.id, group: null}];
            editor.groupElements(editor.elements);
            editor.ungroupElements(editor.elements);
            expect(editor.elements.every((el: any) => el.group === null)).toBe(true);
        });

        it("should duplicate the elements next to the original ones", () => {
            editor.elements = [{id: "el0", page: editor.page.id, x1: 0, y1: 0, x2: 100, y2: 100, name: "Box"}];
            editor.duplicateElements(editor.elements);
            const copy = editor.elements[1];
            expect(copy.id).not.toBe("el0");
            expect(copy).toMatchObject({ x1: 100 + PASTE_OFFSET, x2: 200 + PASTE_OFFSET, y1: 0, selected: true, name: "Copy of Box" });
            expect(editor.elements[0].selected).toBe(false);
        });

        it("should keep the bindings of arrows to the imported elements", () => {
            editor.importElements([
                {id: "a", type: "shape", x1: 0, y1: 0, x2: 10, y2: 10},
                {id: "b", type: "shape", x1: 50, y1: 0, x2: 60, y2: 10},
                {id: "arrow", type: "arrow", x1: 10, y1: 5, x2: 50, y2: 5, startElement: "a", endElement: "missing"},
            ]);
            const [a, , arrow] = editor.getElements();
            expect(arrow.startElement).toBe(a.id);
            expect(arrow.startElement).not.toBe("a");
            expect(arrow.endElement).toBe(null);
        });

        it("should unbind duplicated arrows from the elements that are not duplicated", () => {
            editor.elements = [
                {id: "a", type: "shape", page: editor.page.id, x1: 0, y1: 0, x2: 10, y2: 10},
                {id: "arrow", type: "arrow", page: editor.page.id, x1: 10, y1: 5, x2: 50, y2: 5, startElement: "a", endElement: null},
            ];
            editor.duplicateElements([editor.getElement("arrow")]);
            expect(editor.elements[2].startElement).toBe(null);
            expect(editor.getElement("arrow").startElement).toBe("a");
        });

        it("should update the bound arrows before exporting the document", () => {
            editor.elements = [
                {id: "a", type: "shape", page: editor.page.id, x1: 0, y1: 0, x2: 100, y2: 100},
                {id: "arrow", type: "arrow", page: editor.page.id, x1: 0, y1: 0, x2: 300, y2: 50, startElement: "a", endElement: null},
            ];
            const arrow: any = editor.toJSON().elements.find((el: any) => el.id === "arrow");
            expect(arrow.x1).toBeGreaterThan(100);
            expect(arrow.y1).toBe(50);
        });

        it("should export the elements with only their assets", () => {
            editor.assets = { a1: { type: "image", src: "1" }, a2: { type: "image", src: "2" } };
            editor.elements = [{id: "el0", page: editor.page.id, assetId: "a1"}, {id: "el1", page: editor.page.id}];
            const data = editor.exportElements();
            expect(data.elements).toHaveLength(2);
            expect(Object.keys(data.assets)).toEqual(["a1"]);
        });
    });

    describe("create elements", () => {
        it("should add a text element centered in the provided point", async () => {
            const element = await editor.addTextElement("Hello", 0, 0);
            expect(element).toMatchObject({ type: "text", text: "Hello", x1: -50, x2: 50, y1: -10, y2: 10, textWidth: 100, textHeight: 20 });
            expect(editor.getElements()).toHaveLength(1);
        });

        it("should wrap long texts", async () => {
            const element = await editor.addTextElement("A very long text that does not fit in one line", 0, 0);
            expect(element.autoWidth).toBe(false);
            expect(element.x2 - element.x1).toBe(TEXT_BOX_MIN_WIDTH);
            expect(element.x1).toBe(-TEXT_BOX_MIN_WIDTH / 2);
            expect(element.y2 - element.y1).toBeGreaterThan(20);
        });

        it("should add an image element and register its asset", async () => {
            const element = await editor.addImageElement("data:image/png;base64,1", 0, 0);
            expect(element).toMatchObject({ type: "image", x1: -100, x2: 100, y1: -50, y2: 50 });
            expect(editor.getAsset(element.assetId)?.src).toBe("data:image/png;base64,1");
        });

        it("should add a bookmark element with the provided url", async () => {
            const element = await editor.addBookmarkElement("https://folio.josemi.xyz", 10, 20);
            expect(element).toMatchObject({ type: "bookmark", url: "https://folio.josemi.xyz", x1: 10, y1: 20 });
        });
    });

    describe("selection", () => {
        beforeEach(() => {
            editor.elements = [
                {id: "el0", page: editor.page.id, group: "g1", x1: 0, y1: 0, x2: 10, y2: 10},
                {id: "el1", page: editor.page.id, group: "g1", x1: 20, y1: 0, x2: 30, y2: 10},
                {id: "el2", page: editor.page.id, group: null, x1: 50, y1: 50, x2: 60, y2: 60},
                {id: "el3", page: editor.page.id, group: null, locked: true, x1: 0, y1: 0, x2: 5, y2: 5},
            ];
        });

        const getSelectedIds = () => editor.getSelection().map((el: any) => el.id);

        it("should select all the elements of the group", () => {
            editor.setSelection(["el0"]);
            expect(getSelectedIds()).toEqual(["el0", "el1"]);
        });

        it("should select a single element inside the active group", () => {
            editor.page.activeGroup = "g1";
            editor.setSelection("el0");
            expect(getSelectedIds()).toEqual(["el0"]);
        });

        it("should select the elements inside the selection area, except locked elements", () => {
            editor.setSelectionArea({ x1: -5, y1: -5, x2: 15, y2: 15 });
            expect(getSelectedIds()).toEqual(["el0", "el1"]);
            editor.setSelectionArea({ x1: 45, y1: 45, x2: 70, y2: 70 });
            expect(getSelectedIds()).toEqual(["el2"]);
        });

        it("should use the rotated box of the elements in the selection area", () => {
            // a 100x10 box rotated 90 degrees is a vertical box from (45, -45) to (55, 55)
            editor.elements = [{id: "rotated", page: editor.page.id, group: null, x1: 0, y1: 0, x2: 100, y2: 10, rotation: 90}];
            editor.setSelectionArea({ x1: 40, y1: -50, x2: 60, y2: -40 });
            expect(getSelectedIds()).toEqual(["rotated"]);
            editor.setSelectionArea({ x1: 80, y1: 0, x2: 120, y2: 10 });
            expect(getSelectedIds()).toEqual([]);
        });

        it("should reset the active group when selecting elements outside of it", () => {
            editor.page.activeGroup = "g1";
            editor.setSelection([editor.getElement("el2")]);
            expect(editor.page.activeGroup).toBe(null);
            expect(getSelectedIds()).toEqual(["el2"]);
        });

        it("should select the full group when selecting elements inside and outside the active group", () => {
            editor.page.activeGroup = "g1";
            editor.setSelection(["el0", "el2"]);
            expect(editor.page.activeGroup).toBe(null);
            expect(getSelectedIds()).toEqual(["el0", "el1", "el2"]);
        });

        it("should select elements individually in the active group with the selection area", () => {
            editor.page.activeGroup = "g1";
            editor.setSelectionArea({ x1: -5, y1: -5, x2: 15, y2: 15 });
            expect(getSelectedIds()).toEqual(["el0"]);
        });

        it("should clear the selection", () => {
            editor.setSelection(["el0", "el2"]);
            editor.clearSelection();
            expect(getSelectedIds()).toEqual([]);
        });

        it("should reset the selection after undo", () => {
            editor.lockElements([editor.getElement("el2")]);
            editor.setSelection(["el2"]);
            editor.undo();
            expect(getSelectedIds()).toEqual([]);
        });
    });

    describe("history api", () => {
        it("should report if undo and redo are available", () => {
            expect(editor.canUndo()).toBe(false);
            expect(editor.canRedo()).toBe(false);
            editor.addElements([{id: "el0"}]);
            expect(editor.canUndo()).toBe(true);
            editor.undo();
            expect(editor.canUndo()).toBe(false);
            expect(editor.canRedo()).toBe(true);
        });

        it("should do nothing when there is nothing to undo or redo", () => {
            editor.elements = [{id: "el0", page: editor.page.id}];
            editor.undo();
            editor.redo();
            expect(editor.elements).toHaveLength(1);
        });

        it("should clear the history", () => {
            editor.addElements([{id: "el0"}]);
            editor.clearHistory();
            expect(editor.getHistory()).toHaveLength(0);
            expect(editor.page.historyIndex).toBe(0);
        });

        it("should keep a separate history for each page", () => {
            editor.addElements([{id: "el0"}]);
            editor.addPage({ id: "p2" });
            expect(editor.canUndo()).toBe(false);
        });
    });

    describe("clipboard", () => {
        it("should copy and paste elements with their assets", async () => {
            editor.assets = { a1: { type: "image", src: "data:1" } };
            editor.elements = [{id: "el0", page: editor.page.id, assetId: "a1", x1: 0, y1: 0, x2: 10, y2: 10}];
            await editor.copyElementsToClipboard(editor.elements);
            editor.assets = {};
            await editor.pasteElementsFromClipboard();
            expect(editor.elements).toHaveLength(2);
            const pasted = editor.elements[1];
            expect(pasted.id).not.toBe("el0");
            expect(editor.getAsset(pasted.assetId)?.src).toBe("data:1");
        });

        it("should remove the elements when cutting", async () => {
            editor.elements = [{id: "el0", page: editor.page.id, x1: 0, y1: 0, x2: 10, y2: 10}];
            await editor.cutElementsToClipboard(editor.elements);
            expect(editor.elements).toHaveLength(0);
            await editor.pasteElementsFromClipboard();
            expect(editor.elements).toHaveLength(1);
        });

        it("should paste links as bookmarks and other texts as text elements", async () => {
            clipboard.content = "https://folio.josemi.xyz";
            await editor.pasteElementsFromClipboard();
            clipboard.content = "Hello world";
            await editor.pasteElementsFromClipboard();
            expect(editor.elements.map((el: any) => el.type)).toEqual(["bookmark", "text"]);
            expect(editor.elements[1].text).toBe("Hello world");
        });
    });

    describe("tools", () => {
        const calls: string[] = [];
        // @description create a fake tool class with the provided id
        const createTool = (id: string) => class {
            id = id;
            onEnter() { calls.push(`${id}:enter`); }
            onExit() { calls.push(`${id}:exit`); }
            transition(path: string) { calls.push(`${id}:${path}`); }
        };

        beforeEach(() => {
            calls.length = 0;
            editor = createEditor({ tools: [createTool(TOOLS.SELECT), createTool(TOOLS.DRAG)] });
            editor.update = jest.fn();
        });

        it("should change the current tool", () => {
            expect(editor.getCurrentTool()).toBe(null);
            editor.setCurrentTool(TOOLS.SELECT);
            editor.setCurrentTool(TOOLS.DRAG);
            expect(editor.getCurrentTool().id).toBe(TOOLS.DRAG);
            expect(calls).toEqual(["select:enter", "select:exit", "drag:enter"]);
            expect(editor.update).toHaveBeenCalledTimes(2);
        });

        it("should transition to the provided state of the tool", () => {
            editor.setCurrentTool(`${TOOLS.SELECT}.dragging`);
            expect(calls).toEqual(["select:enter", "select:dragging"]);
        });

        it("should keep the current tool if the tool does not exist", () => {
            const error = jest.spyOn(console, "error").mockImplementation(() => {});
            editor.setCurrentTool(TOOLS.SELECT);
            editor.setCurrentTool("unknown");
            expect(editor.getCurrentTool().id).toBe(TOOLS.SELECT);
            expect(error).toHaveBeenCalled();
            error.mockRestore();
        });

        it("should lock the tool", () => {
            editor.setToolLocked(true);
            expect(editor.getToolLocked()).toBe(true);
            editor.setToolLocked();
            expect(editor.getToolLocked()).toBe(false);
        });
    });

    describe("zoom and size", () => {
        it("should update the zoom and the translation of the page", () => {
            zoom.parseZoomValue.mockImplementation((value: number) => value);
            zoom.getTranslateCoordinatesForNewZoom.mockImplementation(() => ({ translateX: 5, translateY: 6 }));
            editor.setZoom(1.53);
            expect(editor.getZoom()).toBe(1.5);
            expect(editor.page).toMatchObject({ translateX: 5, translateY: 6 });
            editor.resetZoom();
            expect(editor.getZoom()).toBe(ZOOM_DEFAULT);
        });

        it("should fit the zoom to the elements", () => {
            zoom.getZoomToFitElements.mockImplementation(() => ({ zoom: 2, translateX: 10, translateY: 20 }));
            editor.fitZoomToSelection();
            expect(editor.getZoom()).toBe(ZOOM_DEFAULT);
            editor.elements = [{id: "el0", page: editor.page.id}];
            editor.fitZoomToSelection();
            expect(editor.page).toMatchObject({ zoom: 2, translateX: 10, translateY: 20 });
        });

        it("should convert a region to editor coordinates", () => {
            editor.setSize(800, 600);
            Object.assign(editor.page, { translateX: 100, translateY: 50, zoom: 2 });
            expect(editor.width).toBe(800);
            expect(convertRegionToEditorCoordinates(editor, { x1: 100, y1: 50, x2: 300, y2: 250 })).toEqual({ x1: 0, y1: 0, x2: 100, y2: 100 });
        });
    });

    describe("snaps", () => {
        it("should store the active snaps", () => {
            expect(editor.getSnaps()).toEqual([]);
            editor.setSnaps([{ edge: "x", x: 10 }]);
            expect(editor.getSnaps()).toHaveLength(1);
            editor.setSnaps();
            expect(editor.getSnaps()).toEqual([]);
        });
    });
});

import { jest } from "@jest/globals";

jest.unstable_mockModule("../elements.ts", () => ({
    getElementConfig: () => null,
    createElement: () => ({
        id: ""
    }),
    getElementsBoundingRectangle: jest.fn(() => {
        return [ [0, 0], [100, 100] ];
    }),
    measureTextInElement: jest.fn(),
    getElementDisplayName: jest.fn(),
    generateElementId: jest.fn(() => "el::" + Math.random()),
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

const { createEditor } = await import("../editor.ts");

describe("editor", () => {
    let editor: any = null;

    beforeEach(() => {
        editor = createEditor({});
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
});

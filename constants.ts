import { STICKYNOTE_COLORS } from "./lib/utils/colors.ts";

// version of the format of the documents (see lib/document.ts)
export const VERSION = 16;

// default title for new boards
export const DEFAULT_BOARD_TITLE = "Untitled board";

// note: window is not available when the app is prerendered at build time
export const IS_DARWIN = typeof window !== "undefined" && /Mac|iPod|iPhone|iPad/.test(window.navigator.platform);

export const PI = Math.PI;
export const EPSILON = 1e-6;

export const POLYGON = {
    RECTANGLE: "rectangle",
    DIAMOND: "diamond",
    TRIANGLE: "triangle",
};

export const NONE = "none";
export const TRANSPARENT = "transparent";
export const WHITE = "#ffffff";
export const BLACK = "#000000";
export const PRIMARY = "#5053F1";
export const SECONDARY = "#20c997";
export const ACCENT = "#5e5c6c";

export const STICKERS = {
    // SMILING_FACE: "smiling-face",
    SMILING_FACE_WITH_HEART_EYES: "smiling-face-with-heart-eyes",
    FACE_WITH_TEARS_OF_JOY: "face-with-tears-of-joy",
    CONFUSED_FACE: "confused-face",
    SMILING_FACE_WITH_SUNGLASES: "smiling-face-with-sunglases",
    ANGUISHED_FACE: "anguished-face",
    HEART: "heart",
    THUMBS_UP: "thumbs-up",
    THUMBS_DOWN: "thumbs-down",
};

export const EVENTS = {
    POINTER_DOWN: "pointerdown",
    POINTER_MOVE: "pointermove",
    POINTER_UP: "pointerup",
    DOUBLE_CLICK: "dblclick",
    KEY_DOWN: "keydown",
    KEY_UP: "keyup",
    PASTE: "paste",
    RESIZE: "resize",
    WHEEL: "wheel",
    TOUCH_START: "touchstart",
    TOUCH_END: "touchend",
    TOUCH_MOVE: "touchmove",
    GESTURE_START: "gesturestart",
    GESTURE_CHANGE: "gesturechange",
    GESTURE_END: "gestureend",
};

export const CURSORS = {
    NONE: "",
    CROSSHAIR: "crosshair",
    DEFAULT: "default",
    DISABLED: "not-allowed",
    POINTER: "pointer",
    CROSS: "crosshair",
    TEXT: "text",
    GRAB: "grab",
    GRABBING: "grabbing",
    MOVE: "move",
    RESIZE_EW: "ew-resize",
    RESIZE_NS: "ns-resize",
    RESIZE_NESW: "nesw-resize",
    RESIZE_NWSE: "nwse-resize",
};

export const FORM_OPTIONS = {
    COLOR: "color",
    SELECT: "select",
    LABELED_SELECT: "labeled-select",
    COLOR_SELECT: "color-select",
    DROPDOWN_SELECT: "dropdown-select",
    FONT: "font",
    RANGE: "range",
    CHECKBOX: "checkbox",
    PIXELS: "pixels",
    SEPARATOR: "separator",
    IMAGE_SELECT: "image-select",
    TEXT: "text",
    TEXTAREA: "textarea",
    CUSTOM: "custom",
};

export const ELEMENTS = {
    SHAPE: "shape",
    ARROW: "arrow",
    IMAGE: "image",
    TEXT: "text",
    DRAW: "draw",
    NOTE: "note",
    BOOKMARK: "bookmark",
    STICKER: "sticker",
};

export const SHAPES = {
    RECTANGLE: "rectangle",
    ELLIPSE: "ellipse",
    DIAMOND: "diamond",
    TRIANGLE: "triangle",
};

export const ARROW_SHAPES = {
    LINE: "line",
    CONNECTOR: "connector",
};

export const ARROWHEADS = {
    NONE: "none",
    ARROW: "arrow",
    TRIANGLE: "triangle",
    SQUARE: "square",
    CIRCLE: "circle",
    SEGMENT: "segment",
};

// Grid constants
export const GRID_SIZE = 20;

// Zoom constants
export const ZOOM_DEFAULT = 1;
export const ZOOM_STEP = 0.1;
export const ZOOM_MAX = 5;
export const ZOOM_MIN = 0.1;

// Opacity constants (for fill and stroke)
export const OPACITY_DEFAULT = 1;
export const OPACITY_STEP = 0.1;
export const OPACITY_MIN = 0;
export const OPACITY_MAX = 1;

export const OPACITY_HALF = 0.5;
export const OPACITY_NONE = 0;
export const OPACITY_FULL = 1;

// Drawing constants
export const DRAWING_THRESHOLD = 3;
export const DRAWING_OFFSET = 10;

// Hatch fill constants
export const HATCH_ANGLE = PI / 4;
export const HATCH_GAP = 4;

// Text box constants
export const TEXT_BOX_MIN_WIDTH = 400;

// Shapes constants
export const SHAPE_MIN_WIDTH = 150;
export const SHAPE_MIN_HEIGHT = 150;
export const SHAPE_PADDING = 2;

export const MIME_TYPES = {
    FOLIO: "application/vnd.folio+json",
    FOLIO_LIB: "application/vnd.foliolib+json",
    JSON: "application/json",
    PNG: "image/png",
    JPG: "image/jpeg",
    SVG: "image/svg+xml",
};

export const FILE_EXTENSIONS = {
    FOLIO: ".folio",
    FOLIO_LIB: ".foliolib",
    JSON: ".json",
    PNG: ".png",
    JPG: ".jpg",
    SVG: ".svg",
};

// Export constants
export const EXPORT_PADDING = 16;
export const EXPORT_OFFSET = 0.5;
export const EXPORT_FORMATS = {
    PNG: "PNG",
    SVG: "SVG",
};

export const HANDLERS = {
    EDGE_TOP: "edge-top",
    EDGE_BOTTOM: "edge-bottom",
    EDGE_LEFT: "edge-left",
    EDGE_RIGHT: "edge-right",
    CORNER_TOP_LEFT: "corner-top-left",
    CORNER_TOP_RIGHT: "corner-top-right",
    CORNER_BOTTOM_LEFT: "corner-bottom-left",
    CORNER_BOTTOM_RIGHT: "corner-bottom-right",
    NODE_START: "node-start",
    NODE_END: "node-end",
    NODE_MIDDLE: "node-middle",
    ROTATION: "rotation",
};

// Default font faces
export const FONT_FACES = {
    DRAW: "Caveat Brush, cursive",
    SANS: "Roboto, sans-serif",
    SERIF: "Roboto Slab, serif",
    MONO: "Roboto Mono, monospace",
};

// Fonts sources
export const FONT_SOURCES = {
    DRAW: "https://fonts.googleapis.com/css2?family=Caveat+Brush&display=swap",
    SANS: "https://fonts.googleapis.com/css2?family=Roboto&display=swap",
    SERIF: "https://fonts.googleapis.com/css2?family=Roboto+Slab&display=swap",
    MONO: "https://fonts.googleapis.com/css2?family=Roboto+Mono&display=swap",
};

// Fill styles
export const FILL_STYLES = {
    NONE: "none",
    HATCH: "hatch",
    TRANSPARENT: "transparent",
    SOLID: "solid",
};

// Common stroke widths
export const STROKE_WIDTHS = {
    SMALL: 2,
    MEDIUM: 4,
    LARGE: 6,
    XLARGE: 8,
};

// Common text sizes
export const TEXT_SIZES = {
    XSMALL: 8,
    SMALL: 16,
    MEDIUM: 24,
    LARGE: 40,
    XLARGE: 64,
};

export const TEXT_SIZE_STEP = 2;
export const TEXT_SIZE_MIN = 8;
export const TEXT_SIZE_MAX = 256;

// Text aligns
export const TEXT_ALIGNS = {
    LEFT: "left",
    CENTER: "center",
    RIGHT: "right",
    JUSTIFY: "justify",
};
export const TEXT_VERTICAL_ALIGNS = {
    TOP: "top",
    MIDDLE: "middle",
    BOTTOM: "bottom",
};

// Allowed stroke styles
export const STROKES = {
    NONE: "none",
    SOLID: "solid",
    DASHED: "dashed",
    DOTTED: "dotted",
};

// Default values for style attributes of elements
export const DEFAULTS = {
    FILL_COLOR: WHITE,
    FILL_STYLE: FILL_STYLES.SOLID,
    STROKE_COLOR: BLACK,
    STROKE_WIDTH: STROKE_WIDTHS.MEDIUM,
    STROKE_STYLE: STROKES.SOLID,
    TEXT_FONT: FONT_FACES.DRAW,
    TEXT_SIZE: TEXT_SIZES.MEDIUM,
    TEXT_COLOR: BLACK,
    TEXT_ALIGN: TEXT_ALIGNS.CENTER,
    TEXT_VERTICAL_ALIGN: TEXT_VERTICAL_ALIGNS.MIDDLE,
    SHAPE: SHAPES.RECTANGLE,
    ARROW_SHAPE: ARROW_SHAPES.LINE,
    ARROWHEAD_START: ARROWHEADS.NONE,
    ARROWHEAD_END: ARROWHEADS.ARROW,
    OPACITY: OPACITY_DEFAULT,
    NOTE_COLOR: STICKYNOTE_COLORS.yellow,
    STICKER: STICKERS.SMILING_FACE_WITH_HEART_EYES,
    ROTATION: 0,
};

// Fields in elements
export const FIELDS = {
    ID: "id",
    TYPE: "type",
    NAME: "name",
    PAGE: "page",
    VERSION: "version",
    SELECTED: "selected",
    ERASED: "erased",
    CREATING: "creating",
    EDITING: "editing",
    GROUP: "group",
    X_START: "x1",
    X_END: "x2",
    Y_START: "y1",
    Y_END: "y2",
    ROTATION: "rotation",
    FILL_COLOR: "fillColor",
    FILL_STYLE: "fillStyle",
    STROKE_COLOR: "strokeColor",
    STROKE_WIDTH: "strokeWidth",
    STROKE_STYLE: "strokeStyle",
    TEXT: "text",
    TEXT_WIDTH: "textWidth",
    TEXT_HEIGHT: "textHeight",
    // text elements: the width grows with the text (it is not saved, the saved texts with x2 have a fixed width)
    AUTO_WIDTH: "autoWidth",
    TEXT_COLOR: "textColor",
    TEXT_FONT: "textFont",
    TEXT_SIZE: "textSize",
    TEXT_ALIGN: "textAlign",
    TEXT_VERTICAL_ALIGN: "textVerticalAlign",
    SHAPE: "shape",
    ARROW_SHAPE: "arrowShape",
    START_ARROWHEAD: "startArrowhead",
    END_ARROWHEAD: "endArrowhead",
    // arrows: distance from the middle of the line between the ends to the middle of the curve
    BEND: "bend",
    // arrows: ids of the elements where the start and the end of the arrow are bound
    START_ELEMENT: "startElement",
    END_ELEMENT: "endElement",
    OPACITY: "opacity",
    LOCKED: "locked",
    NOTE_COLOR: "noteColor",
    ASSET_ID: "assetId",
    URL: "url",
    STICKER: "sticker",
    POINTS: "points",
};

// Deprecated fields
// Only maintained for the migration script
export const DEPRECATED_FIELDS = {
    BLUR: "blur",
    FILL_OPACITY: "fillOpacity",
    STROKE_OPACITY: "strokeOpacity",
    GROUP: "group",
    NOTE_TEXT: "noteText",
    // the order of the elements is now their position in the list (v16)
    ORDER: "order",
    // the control point of curved arrows is now the bend of the arrow (v16)
    X_CENTER: "xCenter",
    Y_CENTER: "yCenter",
};

export const KEYS = {
    ESCAPE: "Escape",
    BACKSPACE: "Backspace",
    ARROW_DOWN: "ArrowDown",
    ARROW_LEFT: "ArrowLeft",
    ARROW_RIGHT: "ArrowRight",
    ARROW_UP: "ArrowUp",
    C: "c",
    P: "p",
    X: "x",
    Z: "z",
    Y: "y",
};

export const KEY_CODES = {
    D: "KeyD",
    S: "KeyS",
};

// export const ACTIONS = {
//     MOVE: "action:move",
//     SELECT: "action:select",
//     CREATE: "action:create",
//     TRANSLATE: "action:translate",
//     RESIZE: "actionresize",
//     EDIT: "action:edit",
//     ERASE: "action:erase",
//     SCREENSHOT: "action:screenshot",
//     POINTER: "action:pointer",
//     PAGES_MANAGER: "action:pages_manager",
// };

export const TOOLS = {
    DRAG: "drag",
    SELECT: "select",
    ERASER: "erase",
    LASER: "laser",
    ELEMENT: "element",
};

export const CHANGES = {
    CREATE: "change:create",
    UPDATE: "change:update",
    REMOVE: "change:remove",
    // the order of the elements has changed
    ORDER: "change:order",
};

export const STATUS = {
    IDLE: "idle",
    POINTING: "pointing",
    DRAGGING: "dragging",
    CREATING: "creating",
    RESIZING: "resizing",
    TRANSLATING: "translating",
    BRUSHING: "brushing",
    ERASING: "erasing",
    ROTATING: "rotating",
};

// Paste constants
export const PASTE_OFFSET = 20;

// Sticky notes constants
export const NOTE_MIN_WIDTH = 280;
export const NOTE_MIN_HEIGHT = 280;
export const NOTE_TEXT_COLOR = BLACK;
export const NOTE_TEXT_ALIGN = TEXT_ALIGNS.LEFT;
export const NOTE_TEXT_SIZE = TEXT_SIZES.MEDIUM;
export const NOTE_TEXT_FONT = FONT_FACES.DRAW;
export const NOTE_PADDING = 16;
export const NOTE_PLACEHOLDER = "Type something...";

// Laser pointer constants
export const LASER_COLOR = "#e01010";
export const LASER_SIZE = 5;
export const LASER_FADE_DELAY = 1000;
export const LASER_FADE_DURATION = 50;
export const LASER_TENSION = 0.5 * 12;

// Snap constants
export const SNAP_THRESHOLD = GRID_SIZE / 2;
export const SNAP_STROKE_COLOR = "#df2033";
export const SNAP_STROKE_WIDTH = 2;
export const SNAP_EDGE_X = "x";
export const SNAP_EDGE_Y = "y";

// Group constants
export const GROUP_BOUNDS_COLOR = PRIMARY;
export const GROUP_ACTIVE_BOUNDS_COLOR = ACCENT;

// Bookmark constants
export const BOOKMARK_WIDTH = 240;
export const BOOKMARK_HEIGHT = 200;
export const BOOKMARK_OFFSET = 25;

// Sticker constants
export const STICKER_WIDTH = 72;
export const STICKER_HEIGHT = 72;

// Assets types constants
export const ASSETS = {
    IMAGE: "image",
};

// snaps constans
export const SNAPS_STROKE_COLOR = "#E92F8C";
export const SNAPS_STROKE_WIDTH = 2;

// bounds constants
export const BOUNDS_STROKE_COLOR = PRIMARY;
export const BOUNDS_STROKE_WIDTH = 3;
export const BOUNDS_STROKE_DASH = 0;

// brush constants
export const BRUSH_FILL_COLOR = PRIMARY;
export const BRUSH_FILL_OPACITY = 0.3;
export const BRUSH_STROKE_COLOR = NONE;
export const BRUSH_STROKE_WIDTH = 0;
export const BRUSH_STROKE_DASH = 5;

// object dimensions constants
export const OBJECT_DIMENSIONS_FILL_COLOR = PRIMARY;
export const OBJECT_DIMENSIONS_TEXT_COLOR = WHITE;
export const OBJECT_DIMENSIONS_TEXT_SIZE = "0.625rem";

// handlers constants
export const HANDLERS_FILL_COLOR = WHITE;
export const HANDLERS_STROKE_COLOR = PRIMARY;

// screenshot constants
export const SCREENSHOT_STROKE_COLOR = PRIMARY;
export const SCREENSHOT_STROKE_WIDTH = 3;

// library constants
export const LIBRARY_THUMBNAIL_WIDTH = 100;
export const LIBRARY_THUMBNAIL_HEIGHT = 100;
export const LIBRARY_THUMBNAIL_BACKGROUND = WHITE;
// export const LIBRARY_SOURCES = {
//     IMPORTED_FROM_FILE: "imported:file",
// };

// minimap constants
export const MINIMAP_WIDTH = 180;
export const MINIMAP_HEIGHT = 100;
export const MINIMAL_ELEMENT_FILL = "#ABABAB";
export const MINIMAP_ELEMENT_RADIUS = 3;
export const MINIMAP_VISIBLE_FILL = "#F3F4F5";
export const MINIMAP_VISIBLE_RADIUS = 8;

// eraser tool constants
export const ERASER_COLOR = "#cbd5e1";
export const ERASER_SIZE = 16;
export const ERASER_OPACITY = 0.5;
export const ERASER_FADE_DELAY = 100;

// editor actions
export const ACTIONS = {
    CUT: "cut",
    COPY: "copy",
    PASTE: "paste",
    UNDO: "undo",
    REDO: "redo",
    OPEN: "open",
    SAVE: "save",
    CLEAR: "clear",
    SELECT_ALL: "select-all",
    DELETE_SELECTION: "delete-selection",
    DUPLICATE_SELECTION: "duplicate-selection",
    GROUP_SELECTION: "group-selection",
    UNGROUP_SELECTION: "ungroup-selection",
    BRING_FORWARD: "bring-forward",
    SEND_BACKWARD: "send-backward",
    BRING_TO_FRONT: "bring-to-front",
    SEND_TO_BACK: "send-to-back",
    LOCK_SELECTION: "lock-selection",
    UNLOCK_SELECTION: "unlock-selection",
    ADD_SELECTION_TO_LIBRARY: "add-selection-to-library",
    INSERT_LIBRARY_COMPONENT: "library:component:insert",
    EDIT_LIBRARY_COMPONENT: "library:component:edit",
    DELETE_LIBRARY_COMPONENT: "library:component:delete",
    CLEAR_LIBRARY: "clear-library",
    EXPORT_LIBRARY: "export-library",
    LOAD_LIBRARY: "load-library",
    ADD_LIBRARY_COLLECTION: "library:collection:add",
    EDIT_LIBRARY_COLLECTION: "library:collection:edit",
    EXPORT_LIBRARY_COLLECTION: "library:collection:export",
    DELETE_LIBRARY_COLLECTION: "library:collection:delete",
    ZOOM_IN: "zoom-in",
    ZOOM_OUT: "zoom-out",
    ZOOM_RESET: "zoom-reset",
    ZOOM_FIT: "zoom-fit",
    ZOOM_FIT_SELECTION: "zoom-fit-selection",
    CREATE_PAGE: "create-page",
    DELETE_PAGE: "delete-page",
    DUPLICATE_PAGE: "duplicate-page",
    CLEAR_PAGE: "clear-page",
    NEXT_PAGE: "next-page",
    PREVIOUS_PAGE: "prev-page",
    EDIT_PAGE: "page:edit",
    TOGGLE_GRID: "toggle-grid",
    TOGGLE_SNAP_TO_ELEMENTS: "toggle-snap-to-elements",
    TOGGLE_SHOW_DIMENSIONS: "toggle-show-dimensions",
    SHOW_KEYBOARD_SHORTCUTS_DIALOG: "show-keyboard-shortcuts-dialog",
    SHOW_EXPORT_DIALOG: "show-export-dialog",
    SHOW_PREFERENCES_DIALOG: "preferences:show",
    SHOW_COMMANDS: "show-commands",
    TOGGLE_LIBRARY_PANEL: "library:panel:toggle",
    AI_GENERATE_ELEMENTS: "ai-generate-elements",
    AI_TRANSFORM_ELEMENTS: "ai-transform-elements",
    EXPORT_SELECTION_IMAGE: "exportSelection:image",
    EXPORT_SELECTION_CLIPBOARD: "exportSelection:clipboard",
};

export const PREFERENCES = {
    // global preferences
    // THEME: "theme",
    // keyboard shortcuts
    KEYBOARD_SHORTCUTS_ENABLED: "editor.keyboardShortcuts.enabled",
    // gestures
    GESTURES_WHEEL: "editor.gestures.wheel",
    GESTURES_PINCH: "editor.gestures.pinch",
    // editor elements
    MINIMAP_ENABLED: "editor.minimap.enabled",
    MINIMAP_SIDE: "editor.minimap.side",
    LAYERS_ENABLED: "editor.layers.enabled",
    TOOLBAR_ENABLED: "editor.toolbar.enabled",
    TOOLBAR_LOCK_TOOL_VISIBLE: "editor.toolbar.lockToolVisible",
    TOOLBAR_LOCK_TOOL_SIDE: "editor.toolbar.lockToolSide",
    SNAP_TO_ELEMENTS: "editor.snapToElements",
    OBJECT_DIMENSIONS: "editor.objectDimensions",
    // library
    LIBRARY_ENABLED: "library.enabled",
    LIBRARY_EXPORT_ENABLED: "library.export.enabled",
    LIBRARY_EXPORT_COLLECTIONS: "library.export.collections",
    LIBRARY_EXPORT_COMPONENTS: "library.export.components",
    // command palette
    COMMAND_PALETTE_ENABLED: "workbench.commandPalette.enabled",
    COMMAND_PALETTE_SEARCH: "workbench.commandPalette.search",
    // context menu
    CONTEXT_MENU_EXPORT_SELECTION_ENABLED: "workbench.contextMenu.exportSelection.enabled",
    CONTEXT_MENU_EXPORT_SELECTION_INCLUDE_BACKGROUND: "workbench.contextMenu.exportSelection.includeBackground",
    CONTEXT_MENU_EXPORT_SELECTION_IMAGE: "workbench.contextMenu.exportSelection.downloadImage",
    CONTEXT_MENU_EXPORT_SELECTION_CLIPBOARD: "workbench.contextMenu.exportSelection.copyToClipboard",
    // ai
    AI_ENABLED: "ai.enabled",
};

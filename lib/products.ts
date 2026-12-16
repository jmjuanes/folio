import { COLORS } from "./palette.ts";
import type { ModuleType } from "./types/profile.ts";

// identity of a product of folio (a kind of document, opened with its own module)
// note: it is the same in all the installations, so it is not defined in the profiles
export type Product = {
    title: string;
    description: string;
    // icon (from mochicons), and the colors of the background and of the icon
    icon: string;
    iconBackground: string;
    iconForeground: string;
};

// products of folio, by the type of the module that opens their documents
export const PRODUCTS: Partial<Record<ModuleType, Product>> = {
    board: {
        title: "Board",
        description: "An infinite whiteboard to sketch ideas, wireframe interfaces and map out flows.",
        icon: "scribble",
        iconBackground: COLORS.green,
        iconForeground: COLORS.greenDark,
    },
};

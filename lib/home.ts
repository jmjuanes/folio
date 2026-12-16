import type { Entry } from "./types/client.ts";
import type { ProfileModule } from "./types/profile.ts";

// @description get the document of a module that is displayed in the home
// - modules with a fixed document (like the board of folio lite) return that document
// - other modules return the last edited document of their type
// note: documents are sorted by the last edited first, and documents without type are boards
export const getModuleDocument = (module: ProfileModule, documents: Entry[]): Entry | null => {
    if (module.options?.documentId) {
        return documents.find(entry => entry.id === module.options?.documentId) || null;
    }
    return documents.find(entry => (entry.metadata?.type || "board") === module.type) || null;
};

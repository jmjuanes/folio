import { fileOpen, fileSave } from "browser-fs-access";
import { VERSION, MIME_TYPES, FILE_EXTENSIONS } from "../constants.ts";
import { blobToText } from "./utils/blob.js";
import { migrate } from "./migrate.ts";
import type { FolioDocument } from "./document.ts";

// content of a .folio file: the document, and the name of the document (that is saved
// in the metadata of the document, so it is not included in the document)
export type FolioFile = FolioDocument & {
    type: string;
    title?: string;
};

export type ImportedDocument = {
    title: string;
    document: FolioDocument;
};

// @description get the name of the file to export the document
export const getFileName = (title?: string): string => {
    return (title || "untitled").trim().toLowerCase().replace(/ /g, "") || "untitled";
};

// @description create the content of the .folio file of the provided document
export const createFolioFile = (document: FolioDocument, title?: string): FolioFile => {
    return {
        type: MIME_TYPES.FOLIO,
        title: title || "Untitled",
        ...document,
        version: document?.version ?? VERSION,
    };
};

// @description parse the content of a .folio file, migrating the document if it was saved with an older version
// note: files exported with previous versions save the document fields and the title at the same level
export const parseFolioFile = async (content: any): Promise<ImportedDocument> => {
    const { type, title, ...data } = content || {};
    const document = (data?.version === VERSION) ? data : await migrate(data, data?.version);
    return {
        title: title || "Untitled",
        document: document,
    };
};

// @description save the document as a .folio file
export const saveAsJson = (document: FolioDocument, title?: string): Promise<any> => {
    const content = JSON.stringify(createFolioFile(document, title), null, "    ");
    const blob = new Blob([content], { type: MIME_TYPES.FOLIO });
    return fileSave(blob, {
        description: "Folio Export",
        fileName: getFileName(title) + FILE_EXTENSIONS.FOLIO,
        extensions: [
            FILE_EXTENSIONS.FOLIO,
        ],
    });
};

// @description open a .folio file and return the document and its name
export const loadFromJson = async (): Promise<ImportedDocument> => {
    const blob = await fileOpen({
        description: "Folio Import",
        extensions: [
            FILE_EXTENSIONS.FOLIO,
        ],
        multiple: false,
    });
    // check if no blob file has been selected --> cancel load
    if (!blob) {
        return Promise.reject(new Error("No file selected"));
    }
    return parseFolioFile(JSON.parse(await blobToText(blob)));
};

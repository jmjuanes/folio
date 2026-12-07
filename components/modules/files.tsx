import { useCallback } from "react";
import { FileIcon, PlusIcon, UploadIcon, DotsIcon } from "mochicons/react";
import { Button, ButtonVariant } from "../ui/button.tsx";
import { Dropdown } from "../ui/dropdown.tsx";
import { Loading } from "../loading.jsx";
import { ConnectionGuardian } from "../connection.tsx";
import { Dashboard } from "../dashboard.tsx";
import { FORM_OPTIONS } from "../../constants.ts";
import { useStorage } from "../../contexts/storage.tsx";
import { useToaster } from "../../contexts/toaster.tsx";
import { Link } from "../../contexts/router.tsx";
import { useApp } from "../../hooks/use-app.ts";
import { useModule } from "../../hooks/use-module.ts";
import { useConfirm } from "../../hooks/use-confirm.tsx";
import { usePrompt } from "../../hooks/use-prompt.tsx";
import { getModuleUrl } from "../../lib/modules.ts";
import { getRelativeTimeString, formatDate } from "../../lib/utils/dates.ts";
import type { JSX } from "react";
import type { Metadata } from "../../lib/types/client.ts";

// options of the files module, configured in the profile
export type FilesOptions = {
    // title displayed at the top of the list
    title?: string;
};

type DocumentActionsProps = {
    id: string;
    metadata: Metadata;
};

// @description menu with the actions of a document
const DocumentActions = (props: DocumentActionsProps): JSX.Element => {
    const app = useApp();
    const confirm = useConfirm();
    const prompt = usePrompt();
    const toaster = useToaster();
    const name = props.metadata?.name || "Untitled";

    // display an error message if an action fails
    const handleError = useCallback((error: any) => {
        console.error(error);
        toaster.error(error?.message || "Something went wrong.");
    }, [toaster]);

    const handleRename = useCallback(() => {
        prompt({
            title: "Rename document",
            confirmText: "Rename",
            initialData: { name: name },
            items: {
                name: {
                    type: FORM_OPTIONS.TEXT,
                    title: "Name",
                },
            },
            callback: (data: any) => {
                app.renameDocument(props.id, data?.name).catch(handleError);
            },
        });
    }, [app, prompt, props.id, name, handleError]);

    const handleDuplicate = useCallback(() => {
        app.duplicateDocument(props.id)
            .then(() => toaster.success("Document duplicated."))
            .catch(handleError);
    }, [app, toaster, props.id, handleError]);

    const handleDownload = useCallback(() => {
        app.downloadDocument(props.id).catch(handleError);
    }, [app, props.id, handleError]);

    const handleDelete = useCallback(() => {
        confirm({
            title: "Delete document",
            message: `Are you sure you want to delete '${name}'? This action can not be undone.`,
            confirmText: "Delete",
            onSubmit: () => {
                app.deleteDocument(props.id)
                    .then(() => toaster.success("Document deleted."))
                    .catch(handleError);
            },
        });
    }, [app, confirm, toaster, props.id, name, handleError]);

    return (
        <Dropdown.Portal
            id={`files:document:${props.id}`}
            position="bottom-right"
            toggleClassName="flex items-center cursor-pointer"
            toggleRender={() => (
                <div className="flex items-center p-1 rounded-md hover:bg-gray-200 text-gray-600">
                    <DotsIcon />
                </div>
            )}
            contentStyle={{
                position: "fixed",
                zIndex: "50",
            }}
            contentRender={(close?: () => void) => (
                <Dropdown className="w-48 right-0">
                    <Dropdown.Item as="div" onClick={() => { close?.(); handleRename(); }}>
                        <Dropdown.Icon icon="edit" />
                        <span>Rename</span>
                    </Dropdown.Item>
                    <Dropdown.Item as="div" onClick={() => { close?.(); handleDuplicate(); }}>
                        <Dropdown.Icon icon="copy" />
                        <span>Duplicate</span>
                    </Dropdown.Item>
                    <Dropdown.Item as="div" onClick={() => { close?.(); handleDownload(); }}>
                        <Dropdown.Icon icon="download" />
                        <span>Save a copy</span>
                    </Dropdown.Item>
                    <Dropdown.Separator />
                    <Dropdown.Item as="div" onClick={() => { close?.(); handleDelete(); }}>
                        <Dropdown.Icon icon="trash" />
                        <span>Delete</span>
                    </Dropdown.Item>
                    <Dropdown.Separator />
                    <div className="px-2 py-1 text-gray-500 text-2xs">
                        <div>Created <b>{formatDate(props.metadata?.created_at as number)}</b>.</div>
                        <div>Last edited <b>{formatDate(props.metadata?.updated_at as number)}</b>.</div>
                    </div>
                </Dropdown>
            )}
        />
    );
};

type DocumentItemProps = {
    id: string;
    metadata: Metadata;
};

// @description item of the list of documents
const DocumentItem = (props: DocumentItemProps): JSX.Element => {
    return (
        <div className="">
            <div className="flex items-center justify-between gap-4 py-3">
                <Link to={getModuleUrl("board", props.id) || "#"} className="flex items-center gap-2 leading-none min-w-0 text-gray-900">
                    <div className="flex items-center text-base">
                        <FileIcon />
                    </div>
                    <div className="text-sm truncate">{props.metadata?.name || "Untitled"}</div>
                </Link>
                <div className="flex items-center gap-2 shrink-0">
                    {props.metadata?.updated_at && (
                        <div className="text-sm opacity-60 leading-none">
                            <span>{getRelativeTimeString(props.metadata.updated_at)}</span>
                        </div>
                    )}
                    <DocumentActions id={props.id} metadata={props.metadata} />
                </div>
            </div>
            <div className="h-px bg-gray-200 w-full" />
        </div>
    );
};

// @description list of documents of the storage
export const FilesContent = (): JSX.Element => {
    const options = (useModule()?.options || {}) as FilesOptions;
    const storage = useStorage();
    const app = useApp();

    // wait until the documents of the storage are loaded
    if (!storage.ready) {
        return (
            <Loading className="w-full h-full" />
        );
    }

    return (
        <div className="w-full max-w-3xl py-16 px-6 mx-auto">
            <div className="flex items-center justify-between mb-6">
                <div className="leading-none text-3xl font-bold">
                    <span>{options.title || "Files"}</span>
                </div>
                <div className="flex items-center gap-2">
                    <Button variant={ButtonVariant.SECONDARY} onClick={() => app.importDocument()}>
                        <div className="flex items-center text-lg">
                            <UploadIcon />
                        </div>
                        <span className="font-medium">Import</span>
                    </Button>
                    <Button onClick={() => app.createDocument()}>
                        <div className="flex items-center text-lg">
                            <PlusIcon />
                        </div>
                        <span className="font-medium">New board</span>
                    </Button>
                </div>
            </div>
            {storage.documents.length === 0 && (
                <div className="py-12 text-center text-sm text-gray-500">
                    <span>You do not have any documents yet. Create a new board or import one to get started.</span>
                </div>
            )}
            <div className="flex flex-col">
                {storage.documents.map(entry => (
                    <DocumentItem
                        key={entry.id}
                        id={entry.id as string}
                        metadata={entry.metadata || {}}
                    />
                ))}
            </div>
        </div>
    );
};

// @description files module: list of documents, with the actions to manage them
export const FilesModule = (): JSX.Element => {
    return (
        <ConnectionGuardian>
            <Dashboard>
                <FilesContent />
            </Dashboard>
        </ConnectionGuardian>
    );
};

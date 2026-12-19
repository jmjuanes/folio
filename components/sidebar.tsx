import { useCallback, useMemo, useState } from "react";
import classNames from "classnames";
import { renderIcon, DotsIcon } from "mochicons/react";
import { Dropdown } from "./ui/dropdown.tsx";
import { FORM_OPTIONS } from "../constants.ts";
import { useStorage } from "../contexts/storage.tsx";
import { useSession } from "../contexts/session.tsx";
import { useLocation, useNavigate } from "../contexts/router.tsx";
import { useToaster } from "../contexts/toaster.tsx";
import { useApp } from "../hooks/use-app.ts";
import { useConfirm } from "../hooks/use-confirm.tsx";
import { usePrompt } from "../hooks/use-prompt.tsx";
import { getConfig } from "../lib/config.ts";
import { groupByDate, formatDate } from "../lib/utils/dates.ts";
import type { JSX, SyntheticEvent } from "react";
import type { Entry, Metadata } from "../lib/types/client.ts";

// display an error message if an action fails
// note: closing the file picker without selecting a file is not an error
const useErrorHandler = () => {
    const toaster = useToaster();
    return useCallback((error: any) => {
        if (error?.name !== "AbortError" && error?.message !== "No file selected") {
            console.error(error);
            toaster.error(error?.message || "Something went wrong.");
        }
    }, [toaster]);
};

type SidebarButtonProps = {
    icon: string;
    text: string;
    collapsed: boolean;
    disabled?: boolean;
    onClick: (event: SyntheticEvent) => void;
};

// @description button of the sidebar (create, import, settings...)
// note: when the sidebar is collapsed only the icon is displayed
const SidebarButton = (props: SidebarButtonProps): JSX.Element => {
    const buttonClass = classNames({
        "flex items-center gap-2 h-8 px-2 rounded-md select-none shrink-0": true,
        "text-gray-700 hover:bg-gray-200 hover:text-gray-950 cursor-pointer": !props.disabled,
        "text-gray-400 cursor-not-allowed": props.disabled,
    });
    return (
        <div
            className={buttonClass}
            title={props.text}
            onClick={(event: SyntheticEvent) => {
                if (!props.disabled) {
                    props.onClick(event);
                }
            }}
        >
            <div className="flex items-center justify-center text-xl w-6 shrink-0">
                {renderIcon(props.icon)}
            </div>
            {!props.collapsed && (
                <div className="text-sm font-medium truncate">{props.text}</div>
            )}
        </div>
    );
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
    const handleError = useErrorHandler();
    const name = props.metadata?.name || "Untitled";

    const handleRename = useCallback(() => {
        prompt({
            title: "Rename board",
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
            .then(() => toaster.success("Board duplicated."))
            .catch(handleError);
    }, [app, toaster, props.id, handleError]);

    const handleDownload = useCallback(() => {
        app.downloadDocument(props.id).catch(handleError);
    }, [app, props.id, handleError]);

    const handleDelete = useCallback(() => {
        confirm({
            title: "Delete board",
            message: `Are you sure you want to delete '${name}'? This action can not be undone.`,
            confirmText: "Delete",
            onSubmit: () => {
                app.deleteDocument(props.id)
                    .then(() => toaster.success("Board deleted."))
                    .catch(handleError);
            },
        });
    }, [app, confirm, toaster, props.id, name, handleError]);

    return (
        <Dropdown.Portal
            id={`sidebar:document:${props.id}`}
            position="bottom-right"
            toggleClassName="flex items-center cursor-pointer"
            toggleRender={() => (
                <div className="flex items-center p-1 rounded-md hover:bg-gray-300 text-gray-600">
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
                    <Dropdown.Item as="div" disabled={!app.canCreateDocument} onClick={() => { close?.(); handleDuplicate(); }}>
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
    active: boolean;
};

// @description item of the list of documents: clicking on it opens the document
const DocumentItem = (props: DocumentItemProps): JSX.Element => {
    const navigate = useNavigate();
    const itemClass = classNames({
        "group flex items-center gap-2 h-8 pl-2 pr-1 rounded-md cursor-pointer select-none": true,
        "bg-gray-200 text-gray-950": props.active,
        "text-gray-700 hover:bg-gray-200 hover:text-gray-950": !props.active,
    });
    return (
        <div className={itemClass} title={props.metadata?.name || "Untitled"} onClick={() => navigate(props.id)}>
            <div className="text-sm font-medium truncate grow-1">
                {props.metadata?.name || "Untitled"}
            </div>
            <div className="shrink-0" onClick={(event: SyntheticEvent) => event.stopPropagation()}>
                <DocumentActions id={props.id} metadata={props.metadata} />
            </div>
        </div>
    );
};

type DocumentsGroupProps = {
    title: string;
    documents: Entry[];
};

// @description group of documents edited in the same period (today, yesterday...)
const DocumentsGroup = (props: DocumentsGroupProps): JSX.Element | null => {
    const location = useLocation();
    if (props.documents.length === 0) {
        return null;
    }
    return (
        <div className="flex flex-col gap-1">
            <div className="px-2 text-xs font-bold text-gray-500">{props.title}</div>
            {props.documents.map(entry => (
                <DocumentItem
                    key={entry.id}
                    id={entry.id as string}
                    metadata={entry.metadata || {}}
                    active={entry.id === location}
                />
            ))}
        </div>
    );
};

// @description list of documents, grouped by the date of the last edition
const DocumentsList = (): JSX.Element => {
    const storage = useStorage();
    const groups = useMemo(() => {
        return groupByDate(storage.documents || [], entry => entry.metadata?.updated_at);
    }, [storage.documents]);
    return (
        <div className="flex flex-col gap-4">
            <DocumentsGroup title="Today" documents={groups.today} />
            <DocumentsGroup title="Yesterday" documents={groups.yesterday} />
            <DocumentsGroup title="This week" documents={groups.thisWeek} />
            <DocumentsGroup title="This month" documents={groups.thisMonth} />
            <DocumentsGroup title="Older" documents={groups.others} />
        </div>
    );
};

// @description sidebar of the app, with the list of documents and the actions to manage them
// note: when the sidebar is collapsed only the icons of the actions are displayed
export const Sidebar = (): JSX.Element => {
    const app = useApp();
    const session = useSession();
    const handleError = useErrorHandler();
    const [collapsed, setCollapsed] = useState<boolean>(false);
    const maxDocuments = getConfig("quotas.maxDocuments");

    // the disconnect button is only displayed when the client needs credentials to connect
    const displayDisconnect = Object.keys(session.fields || {}).length > 0;

    return (
        <div className={classNames("h-full shrink-0 flex flex-col gap-4 p-3", collapsed ? "w-16" : "w-64")}>
            <div className="flex items-center justify-between">
                {!collapsed && (
                    <div className="pl-2 font-bold text-xl leading-none text-gray-950 select-none">
                        <span>folio.</span>
                    </div>
                )}
                <SidebarButton
                    icon={collapsed ? "sidebar-left-open" : "sidebar-left-close"}
                    text={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                    collapsed={true}
                    onClick={() => setCollapsed(!collapsed)}
                />
            </div>
            <div className="flex flex-col gap-1">
                <SidebarButton
                    icon="plus"
                    text="New board"
                    collapsed={collapsed}
                    disabled={!app.canCreateDocument}
                    onClick={() => app.createDocument().catch(handleError)}
                />
                <SidebarButton
                    icon="upload"
                    text="Import"
                    collapsed={collapsed}
                    disabled={!app.canCreateDocument}
                    onClick={() => app.importDocument().catch(handleError)}
                />
                {!collapsed && !app.canCreateDocument && (
                    <div className="px-2 pt-1 text-2xs text-gray-500">
                        <span>This version of Folio is limited to {maxDocuments} {maxDocuments === 1 ? "board" : "boards"}.</span>
                    </div>
                )}
            </div>
            <div className="grow-1 min-h-0 overflow-y-auto">
                {!collapsed && (
                    <DocumentsList />
                )}
            </div>
            {displayDisconnect && (
                <div className="flex flex-col gap-1">
                    <SidebarButton
                        icon="logout"
                        text="Disconnect"
                        collapsed={collapsed}
                        onClick={() => session.disconnect()}
                    />
                </div>
            )}
        </div>
    );
};

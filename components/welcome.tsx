import { Fragment } from "react";
import { renderIcon, DrawingIcon, FolderIcon } from "mochicons/react";
import { ACTIONS } from "../constants.ts";
import { Button, ButtonVariant } from "./ui/button.tsx";
import { Centered } from "./ui/centered.tsx";
import { Overlay } from "./ui/overlay.tsx";
import { useActions } from "../contexts/actions.tsx";
import { getConfig } from "../lib/config.ts";
import type { JSX } from "react";

export type WelcomeProps = {
    onClose: () => void;
};

// @description content of the welcome dialog, configured in the profile ("ui.welcome.*")
export const WelcomeContent = (props: WelcomeProps): JSX.Element => {
    const { dispatchAction } = useActions();
    const features = getConfig("ui.welcome.features");
    return (
        <div className="w-full max-w-lg p-8 rounded-3xl border-1 border-gray-200 bg-white shadow-lg">
            <div className="pt-8 pb-8 select-none">
                <div className="mb-4 font-bold text-5xl leading-none tracking-tight">
                    <span>{getConfig("ui.welcome.title")}</span>
                </div>
                <div className="text-gray-600">
                    <span>{getConfig("ui.welcome.description")}</span>
                </div>
            </div>
            {features.length > 0 && (
                <div className="flex gap-2 w-full pb-6">
                    {features.map(feature => (
                        <div key={feature.title} className="rounded-md p-4 w-full bg-gray-100">
                            <div className="text-3xl flex mb-1">
                                {renderIcon(feature.icon)}
                            </div>
                            <div className="text-sm font-bold">{feature.title}</div>
                            <div className="text-2xs">{feature.description}</div>
                        </div>
                    ))}
                </div>
            )}
            <div className="flex items-center gap-2">
                <Button className="w-full" onClick={() => props.onClose()}>
                    <div className="flex items-center text-lg">
                        <DrawingIcon />
                    </div>
                    <div className="font-bold">Start drawing</div>
                </Button>
                <Button
                    variant={ButtonVariant.SECONDARY}
                    className="w-full"
                    onClick={() => {
                        // note: opening a file replaces the content of the current board
                        props.onClose();
                        dispatchAction(ACTIONS.OPEN);
                    }}
                >
                    <div className="flex items-center text-lg">
                        <FolderIcon />
                    </div>
                    <div className="font-medium">Load from file</div>
                </Button>
            </div>
        </div>
    );
};

// @description welcome dialog, displayed over the board when the app is opened
// note: it must be rendered inside the editor, as it uses the actions of the editor
export const Welcome = (props: WelcomeProps): JSX.Element => {
    return (
        <Fragment>
            <Overlay className="z-50" onClick={() => props.onClose()} />
            <Centered className="fixed h-full z-50 pointer-events-none">
                <div className="w-full max-w-lg pointer-events-auto">
                    <WelcomeContent onClose={props.onClose} />
                </div>
            </Centered>
        </Fragment>
    );
};

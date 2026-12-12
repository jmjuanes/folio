import React from "react";
import { ImageIcon, renderIcon } from "mochicons/react";
import { TRANSPARENT, NONE, BOOKMARK_WIDTH, BOOKMARK_OFFSET } from "../../constants.ts";
import { copyTextToClipboard } from "../../lib/utils/clipboard.js";
import { stopEventPropagation } from "../../lib/utils/events.js";

export type BookmarkElementProps = {
    id: string;
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    // url of the bookmark
    url?: string;
    opacity?: number;
    selected?: boolean;
    onPointerDown?: (event: React.PointerEvent<SVGRectElement>) => void;
};

type BookmarkActionButtonProps = {
    icon: string;
    onPointerDown?: () => void;
};

// @description bookmark action button
const BookmarkActionButton = (props: BookmarkActionButtonProps): React.JSX.Element => (
    <div onPointerDown={props.onPointerDown} className="cursor-pointer flex text-xl p-2 rounded-md border-1 border-gray-200 bg-white hover:bg-gray-100">
        {renderIcon(props.icon)}
    </div>
);

// @description bookmark element
export const BookmarkElement = (props: BookmarkElementProps): React.JSX.Element => {
    const url = props.url || "";
    const width = props.x2 - props.x1;
    const height = props.y2 - props.y1;
    const style: React.CSSProperties = {
        height: height + "px",
        width: width + "px",
        transform: `translateX(${BOOKMARK_OFFSET}px) translateY(${BOOKMARK_OFFSET}px)`,
        pointerEvents: "none",
        opacity: props.opacity,
    };
    return (
        <g>
            <foreignObject
                x={props.x1 - BOOKMARK_OFFSET}
                y={props.y1 - BOOKMARK_OFFSET}
                width={width + (2 * BOOKMARK_OFFSET)}
                height={height + (2 * BOOKMARK_OFFSET)}
            >
                <div className="select-none flex flex-col rounded-md bg-white shadow-sm overflow-hidden border-1 border-gray-200" style={style}>
                    <div className="flex items-center justify-center bg-gray-100 grow-1">
                        <div className="flex text-5xl text-gray-500">
                            <ImageIcon />
                        </div>
                    </div>
                    <div className="p-3 bg-white">
                        <div className="text-xs w-full truncate">
                            <strong>{url}</strong>
                        </div>
                    </div>
                </div>
            </foreignObject>
            <rect
                data-element={props.id}
                x={props.x1}
                y={props.y1}
                width={Math.max(1, width)}
                height={Math.max(1, height)}
                rx="0"
                fill={TRANSPARENT}
                stroke={NONE}
                onPointerDown={props.onPointerDown}
            />
            {props.selected && (
                <foreignObject x={props.x1} y={props.y1 - 50} width={BOOKMARK_WIDTH} height={50}>
                    <div className="flex justify-center gap-2" onPointerDown={stopEventPropagation}>
                        <BookmarkActionButton
                            icon="clipboard"
                            onPointerDown={() => copyTextToClipboard(url)}
                        />
                        <a href={url} target="_blank" className="flex">
                            <BookmarkActionButton icon="external-link" />
                        </a>
                    </div>
                </foreignObject>
            )}
        </g>
    );
};

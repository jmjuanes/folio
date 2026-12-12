import React from "react";
import { useAssets } from "../../contexts/assets.jsx";
import { getElementSize } from "../../lib/elements.ts";

export type ImageElementProps = {
    id: string;
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    rotation?: number;
    assetId: string;
    opacity?: number;
    onPointerDown?: (event: React.PointerEvent<SVGImageElement>) => void;
    onDoubleClick?: (event: React.MouseEvent<SVGImageElement, MouseEvent>) => void;
};

export const ImageElement = (props: ImageElementProps): React.JSX.Element => {
    const [ width, height, x, y ] = getElementSize(props);
    const rotation = props.rotation || 0;
    const assets = useAssets() as any;
    const dataUrl = assets[props.assetId]?.src || "";

    return (
        <g transform={`translate(${x},${y}) rotate(${rotation}, ${width / 2}, ${height / 2})`} opacity={props.opacity}>
            <image
                data-element={props.id}
                x={0}
                y={0}
                width={width}
                height={height}
                href={dataUrl}
                preserveAspectRatio="none"
                onPointerDown={props.onPointerDown}
                onDoubleClick={props.onDoubleClick}
            />
        </g>
    );
};

import React from "react";
import {
    STROKES,
    SHAPES,
    BLACK,
    NONE,
    TRANSPARENT,
    FILL_STYLES,
    OPACITY_HALF,
    OPACITY_NONE,
    OPACITY_FULL,
    HATCH_ANGLE,
    HATCH_GAP,
} from "../../constants.ts";
import {
    getBalancedDash,
    getEllipsePerimeter,
    getPointsDistance,
} from "../../lib/utils/math.ts";
import {
    getPolygonPath,
    getPolygonHatchPath,
    getEllipseHatchPath,
} from "../../lib/utils/paths.ts";
import { getElementSize } from "../../lib/elements.ts";
import { getBoxTransform } from "../../lib/box.ts";
import type { Point, Segment } from "../../lib/utils/math.ts";

export type ShapeElementProps = {
    id: string;
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    // rotation in degrees around the center of the element
    rotation?: number;
    shape?: string;
    fillColor?: string;
    fillStyle?: string;
    strokeColor?: string;
    strokeWidth?: number;
    strokeStyle?: string;
    opacity?: number;
    onPointerDown?: (event: React.PointerEvent<SVGRectElement>) => void;
    onDoubleClick?: (event: React.MouseEvent<SVGRectElement, MouseEvent>) => void;
};

type HatchFillProps = {
    type: string;
    width: number;
    height: number;
    path?: Segment[];
    strokeColor: string;
    strokeWidth: number;
};

type SimpleLineProps = {
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    strokeColor: string;
    strokeWidth: number;
    strokeStyle?: string;
};

type ShapeProps = {
    type?: string;
    width: number;
    height: number;
    fillStyle?: string;
    fillColor: string;
    strokeColor: string;
    strokeWidth: number;
    strokeStyle?: string;
};

// @description lines to fill a shape with the hatch style
const HatchFill = (props: HatchFillProps): React.JSX.Element => {
    const lines = React.useMemo(() => {
        const center: Point = [props.width / 2, props.height / 2];
        const gap = HATCH_GAP * props.strokeWidth;
        if (props.type === SHAPES.ELLIPSE) {
            return getEllipseHatchPath(props.width, props.height, center, HATCH_ANGLE, gap);
        }
        else {
            return getPolygonHatchPath(props.path || [], center, HATCH_ANGLE, gap);
        }
    }, [ props.type, props.width, props.height, props.strokeWidth ]);

    return (
        <React.Fragment>
            {lines.map((line: Segment, index: number) => (
                <path
                    key={index}
                    d={`M${line[0][0]},${line[0][1]}L${line[1][0]},${line[1][1]}`}
                    fill={NONE}
                    stroke={props.strokeColor}
                    strokeWidth={props.strokeWidth}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                />
            ))}
        </React.Fragment>
    );
};

// @description line of a polygon, with the stroke style
const SimpleLine = (props: SimpleLineProps): React.JSX.Element => {
    const strokeOpacity = props.strokeStyle === STROKES.NONE ? OPACITY_NONE : OPACITY_FULL;
    const [strokeDasharray, strokeDashoffset] = React.useMemo(() => {
        const strokeStyle = props.strokeStyle;
        const length = getPointsDistance(
            [props.x1, props.y1],
            [props.x2, props.y2],
        );
        if (strokeStyle === STROKES.DASHED || strokeStyle === STROKES.DOTTED) {
            return getBalancedDash(length, props.strokeWidth, strokeStyle);
        }
        return [ "none", "none" ];
    }, [ props.strokeWidth, props.strokeStyle, props.x1, props.y1, props.x2, props.y2 ]);

    return (
        <line
            x1={props.x1}
            y1={props.y1}
            x2={props.x2}
            y2={props.y2}
            fill="none"
            stroke={props.strokeColor}
            strokeWidth={props.strokeWidth}
            strokeOpacity={strokeOpacity}
            strokeDasharray={strokeDasharray}
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
            strokeLinejoin="round"
        />
    );
};

// @description ellipse shape
const EllipseShape = (props: ShapeProps): React.JSX.Element => {
    const rx = props.width / 2;
    const ry = props.height / 2;
    const strokeOpacity = props.strokeStyle === STROKES.NONE ? OPACITY_NONE : OPACITY_FULL;
    const [strokeDasharray, strokeDashoffset] = React.useMemo(() => {
        const length = getEllipsePerimeter(rx, ry);
        const strokeStyle = props.strokeStyle;
        if (strokeStyle === STROKES.DASHED || strokeStyle === STROKES.DOTTED) {
            return getBalancedDash(length, props.strokeWidth, strokeStyle);
        }
        return [ "none", "none" ];
    }, [ rx, ry, props.strokeWidth, props.strokeStyle ]);
    return (
        <React.Fragment>
            {props.fillColor !== TRANSPARENT && props.width > 1 && props.height > 1 && (
                <React.Fragment>
                    {props.fillStyle === FILL_STYLES.HATCH && (
                        <HatchFill
                            type={SHAPES.ELLIPSE}
                            width={props.width}
                            height={props.height}
                            strokeColor={props.fillColor}
                            strokeWidth={props.strokeWidth / 2}
                        />
                    )}
                    {(props.fillStyle === FILL_STYLES.SOLID || props.fillStyle === FILL_STYLES.TRANSPARENT) && (
                        <ellipse
                            cx={rx}
                            cy={ry}
                            rx={rx}
                            ry={ry}
                            fill={props.fillColor}
                            stroke={NONE}
                            opacity={props.fillStyle === FILL_STYLES.TRANSPARENT ? OPACITY_HALF : 1}
                        />
                    )}
                </React.Fragment>
            )}
            <ellipse
                cx={rx}
                cy={ry}
                rx={rx}
                ry={ry}
                fill={NONE}
                stroke={props.strokeColor}
                strokeWidth={props.strokeWidth}
                strokeOpacity={strokeOpacity}
                strokeDasharray={strokeDasharray}
                strokeDashoffset={strokeDashoffset}
                strokeLinecap="round"
                strokeLinejoin="round"
            />
        </React.Fragment>
    );
};

// @description polygon shapes (rectangle, diamond, triangle...)
const PolygonShape = (props: ShapeProps): React.JSX.Element => {
    const polygonOpacity = props.fillStyle === FILL_STYLES.TRANSPARENT ? OPACITY_HALF : OPACITY_FULL;
    const polygonPath = React.useMemo(() => {
        return getPolygonPath(props.type || "", props.width, props.height);
    }, [ props.type, props.width, props.height ]);

    return (
        <React.Fragment>
            {props.fillColor !== TRANSPARENT && props.width > 1 && props.height > 1 && (
                <React.Fragment>
                    {props.fillStyle === FILL_STYLES.HATCH && (
                        <HatchFill
                            type={props.type || ""}
                            path={polygonPath}
                            width={props.width}
                            height={props.height}
                            strokeColor={props.fillColor}
                            strokeWidth={props.strokeWidth / 2}
                        />
                    )}
                    {(props.fillStyle === FILL_STYLES.SOLID || props.fillStyle === FILL_STYLES.TRANSPARENT) && (
                        <polygon
                            points={polygonPath.map((p: Segment) => `${p[0][0]},${p[0][1]}`).join(" ")}
                            fill={props.fillColor}
                            stroke={NONE}
                            opacity={polygonOpacity}
                        />
                    )}
                </React.Fragment>
            )}
            {polygonPath.map((path: Segment, index: number) => (
                <SimpleLine
                    key={index}
                    x1={path[0][0]}
                    y1={path[0][1]}
                    x2={path[1][0]}
                    y2={path[1][1]}
                    strokeColor={props.strokeColor}
                    strokeWidth={props.strokeWidth}
                    strokeStyle={props.strokeStyle}
                />
            ))}
        </React.Fragment>
    );
};

// @description render a shape element
// note: the shape is drawn in the box of the element and rotated around its center
export const ShapeElement = (props: ShapeElementProps): React.JSX.Element => {
    const [ width, height ] = getElementSize(props);
    const fillColor = props.fillColor ?? TRANSPARENT;
    const strokeColor = props.strokeColor ?? BLACK;
    const strokeWidth = props.strokeWidth ?? 0;
    return (
        <g transform={getBoxTransform(props)} opacity={props.opacity}>
            {props.shape !== SHAPES.ELLIPSE && (
                <PolygonShape
                    type={props.shape}
                    width={width}
                    height={height}
                    fillStyle={props.fillStyle}
                    fillColor={fillColor}
                    strokeWidth={strokeWidth}
                    strokeColor={strokeColor}
                    strokeStyle={props.strokeStyle}
                />
            )}
            {props.shape === SHAPES.ELLIPSE && (
                <EllipseShape
                    width={width}
                    height={height}
                    fillStyle={props.fillStyle}
                    fillColor={fillColor}
                    strokeWidth={strokeWidth}
                    strokeColor={strokeColor}
                    strokeStyle={props.strokeStyle}
                />
            )}
            <rect
                data-element={props.id}
                x="0"
                y="0"
                width={Math.max(1, width)}
                height={Math.max(1, height)}
                rx="0"
                fill={TRANSPARENT}
                stroke={NONE}
                onPointerDown={props.onPointerDown}
                onDoubleClick={props.onDoubleClick}
            />
        </g>
    );
};

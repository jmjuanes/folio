import React from "react";
import {
    STROKES,
    ARROWHEADS,
    BLACK,
    NONE,
    TRANSPARENT,
    OPACITY_FULL,
    OPACITY_NONE,
    ARROW_SHAPES,
} from "../../constants.ts";
import { getBalancedDash, getPointsDistance } from "../../lib/utils/math.ts";
import { getCurvePath, getConnectorPath } from "../../lib/utils/paths.ts";
import { getArrowCurveControlPoint } from "../../lib/arrows.ts";
import { Arrowhead } from "./arrow-head.tsx";
import type { Point } from "../../lib/utils/math.ts";

export type ArrowElementProps = {
    id: string;
    // start point (x1, y1) and end point (x2, y2) of the arrow
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    // distance from the middle of the line to the middle of the curve
    bend?: number;
    arrowShape?: string;
    startArrowhead?: string;
    endArrowhead?: string;
    strokeColor?: string;
    strokeWidth?: number;
    strokeStyle?: string;
    opacity?: number;
    onPointerDown?: (event: React.PointerEvent<SVGElement>) => void;
};

// @description get the points used to calculate the direction of the arrowheads: the arrowhead of
// the start points to the start from this point, and the arrowhead of the end points to the end
export const getArrowheadsDirection = (props: ArrowElementProps): [Point, Point] => {
    if (props.arrowShape === ARROW_SHAPES.CONNECTOR) {
        // connectors start and end horizontally if they are wider than taller (see getConnectorPath)
        const horizontal = Math.abs(props.x1 - props.x2) > Math.abs(props.y1 - props.y2);
        return horizontal ? [[props.x2, props.y1], [props.x1, props.y2]] : [[props.x1, props.y2], [props.x2, props.y1]];
    }
    const control = getArrowCurveControlPoint(props);
    return [control || [props.x2, props.y2], control || [props.x1, props.y1]];
};

// @description arrow element component
export const ArrowElement = (props: ArrowElementProps): React.JSX.Element => {
    const x = Math.min(props.x1, props.x2);
    const y = Math.min(props.y1, props.y2);
    const strokeColor = props.strokeColor ?? BLACK;
    const strokeWidth = props.strokeWidth ?? 0;
    const strokeOpacity = props.strokeStyle === STROKES.NONE ? OPACITY_NONE : OPACITY_FULL;
    const [strokeDasharray, strokeDashoffset] = React.useMemo(() => {
        if (props.strokeStyle === STROKES.DASHED || props.strokeStyle === STROKES.DOTTED) {
            const length = getPointsDistance([props.x1, props.y1], [props.x2, props.y2]);
            return getBalancedDash(length, strokeWidth, props.strokeStyle);
        }
        return [NONE, NONE];
    }, [strokeWidth, props.strokeStyle, props.x1, props.y1, props.x2, props.y2]);
    const arrowPath = React.useMemo(() => {
        const points: Point[] = [[props.x1 - x, props.y1 - y], [props.x2 - x, props.y2 - y]];
        if (props.arrowShape === ARROW_SHAPES.CONNECTOR) {
            return getConnectorPath(points);
        }
        const control = getArrowCurveControlPoint(props);
        return getCurvePath(points, control ? [control[0] - x, control[1] - y] : null);
    }, [props.x1, props.y1, props.x2, props.y2, props.bend, props.arrowShape]);
    const [startDirection, endDirection] = getArrowheadsDirection(props);

    return (
        <g transform={`translate(${x},${y})`} opacity={props.opacity}>
            <rect
                x={-strokeWidth}
                y={-strokeWidth}
                width={Math.abs(props.x1 - props.x2) + 2 * strokeWidth}
                height={Math.abs(props.y1 - props.y2) + 2 * strokeWidth}
                fill={NONE}
                stroke={NONE}
            />
            <path
                data-element={props.id}
                d={arrowPath}
                fill={NONE}
                stroke={strokeColor}
                strokeWidth={strokeWidth}
                strokeDasharray={strokeDasharray}
                strokeDashoffset={strokeDashoffset}
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeOpacity={strokeOpacity}
                onPointerDown={props.onPointerDown}
            />
            {props.startArrowhead && props.startArrowhead !== ARROWHEADS.NONE && (
                <Arrowhead
                    id={props.id}
                    type={props.startArrowhead}
                    x={props.x1 - x}
                    y={props.y1 - y}
                    x2={startDirection[0] - x}
                    y2={startDirection[1] - y}
                    strokeWidth={strokeWidth}
                    strokeColor={strokeColor}
                    strokeOpacity={strokeOpacity}
                    onPointerDown={props.onPointerDown}
                />
            )}
            {props.endArrowhead && props.endArrowhead !== ARROWHEADS.NONE && (
                <Arrowhead
                    id={props.id}
                    type={props.endArrowhead}
                    x={props.x2 - x}
                    y={props.y2 - y}
                    x2={endDirection[0] - x}
                    y2={endDirection[1] - y}
                    strokeWidth={strokeWidth}
                    strokeColor={strokeColor}
                    strokeOpacity={strokeOpacity}
                    onPointerDown={props.onPointerDown}
                />
            )}
            <path
                data-element={props.id}
                d={arrowPath}
                fill={TRANSPARENT}
                stroke={TRANSPARENT}
                strokeWidth={Math.max(strokeWidth, 2) * 4}
                onPointerDown={props.onPointerDown}
            />
        </g>
    );
};

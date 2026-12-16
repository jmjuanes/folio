import classNames from "classnames";
import { fill } from "./styles.ts";
import type { JSX, PropsWithChildren, ReactNode } from "react";

export type SectionProps = PropsWithChildren<{
    id?: string;
    className?: string;
}>;

// @description section of a public page
export const Section = (props: SectionProps): JSX.Element => {
    return (
        <section id={props.id} className={classNames("w-full py-16 md:py-24", props.className)}>
            <div className="w-full max-w-7xl mx-auto px-6">
                {props.children}
            </div>
        </section>
    );
};

export type SectionHeadingProps = {
    label: string;
    title: ReactNode;
    description?: string;
};

// @description heading of a section
export const SectionHeading = (props: SectionHeadingProps): JSX.Element => {
    return (
        <div className="flex flex-col gap-4 max-w-3xl mb-12">
            <div className="text-sm font-bold uppercase tracking-widest text-gray-500">{props.label}</div>
            <h2 className="text-4xl md:text-6xl font-semibold tracking-tighter leading-none text-gray-950">{props.title}</h2>
            {props.description && (
                <p className="text-xl leading-snug text-gray-600">{props.description}</p>
            )}
        </div>
    );
};

export type IllustrationFrameProps = PropsWithChildren<{
    // height of the frame
    className: string;
    // background color of the frame (gray by default)
    color?: string;
}>;

// @description frame of an illustration
// note: all the frames of a section have the same height, so the texts below them are aligned
export const IllustrationFrame = (props: IllustrationFrameProps): JSX.Element => {
    const frameClass = classNames(props.className, {
        "relative flex items-center justify-center p-8 rounded-md overflow-hidden": true,
        "bg-gray-100": !props.color,
    });
    return (
        <div className={frameClass} style={props.color ? fill(props.color) : undefined}>
            {props.children}
        </div>
    );
};

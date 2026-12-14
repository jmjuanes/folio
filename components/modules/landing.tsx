import classNames from "classnames";
import { renderIcon } from "mochicons/react";
import { Link } from "../../contexts/router.tsx";
import { getModuleUrl } from "../../lib/modules.ts";
import type { CSSProperties, JSX, PropsWithChildren, ReactNode } from "react";

// external links of the landing
const REPOSITORY_URL = process.env.URL_REPOSITORY as string;
const ISSUES_URL = process.env.URL_ISSUES as string;
const RELEASES_URL = `${REPOSITORY_URL}/releases`;
// note: the documentation is written in markdown files in the docs folder of the repository
const DOCS_URL = `${REPOSITORY_URL}/tree/main/docs`;
const STUDIO_IMAGE_URL = "https://github.com/jmjuanes/folio/pkgs/container/folio-studio";
const STUDIO_COMMAND = "docker pull ghcr.io/jmjuanes/folio-studio";

// dotted background of the canvas illustrations
const DOTTED_BACKGROUND: CSSProperties = {
    backgroundImage: "radial-gradient(circle, #d4d4d4 1.5px, transparent 1.5px)",
    backgroundSize: "24px 24px",
};

// palette of the landing: black and grays (from lowcss) and the green of the folio brand
// note: these colors are not available in lowcss, so they are applied with the style attribute
const COLORS = {
    green: "#c2ef72",
    // light tone, used for big surfaces
    greenLight: "#f1f9e3",
    // dark tone, used for strokes and selections
    greenDark: "#5f8a1c",
    // pastel colors, used only in the illustrations
    yellow: "#ffe27a",
    pink: "#ffb3d1",
    blue: "#a5d8ff",
    orange: "#ffc078",
};

// get the style to fill an element with the given color of the palette
const fill = (color: string): CSSProperties => {
    return { backgroundColor: color };
};

// font of the landing (loaded in template.html)
// note: the landing uses its own font, different from the font of the app
const LANDING_FONT: CSSProperties = {
    fontFamily: "'Geist', sans-serif",
};

// get the url to open the app: the files module if it is enabled, or the board
const getAppUrl = (): string => {
    return getModuleUrl("files") || getModuleUrl("board") || "./";
};

// @description logo of folio
const Logo = (): JSX.Element => {
    return (
        <div className="font-bold text-3xl leading-none tracking-tight select-none">
            <span>Folio.</span>
        </div>
    );
};

type ButtonLinkProps = PropsWithChildren<{
    to: string;
    className?: string;
    style?: CSSProperties;
}>;

// @description link to open the app, displayed as a big button
const AppButton = (props: ButtonLinkProps): JSX.Element => {
    const buttonClass = classNames("inline-flex items-center gap-2 px-6 py-3 rounded-lg font-bold text-lg", props.className);
    return (
        <Link to={props.to} className={buttonClass} style={props.style}>
            {props.children}
        </Link>
    );
};

// @description navbar of the landing
const Navbar = (): JSX.Element => {
    return (
        <div className="sticky top-0 z-40 w-full bg-white glass" style={{backgroundColor: "rgba(255,255,255,0.85)"}}>
            <div className="w-full max-w-7xl mx-auto px-6 py-4 flex items-center justify-between gap-6">
                <Link to="./" className="flex items-center">
                    <Logo />
                </Link>
                <div className="hidden md:flex items-center gap-8 font-medium text-gray-700">
                    <a href="#features" className="hover:text-gray-950">Features</a>
                    <a href="#setup" className="hover:text-gray-950">Lite &amp; Studio</a>
                    <a href="#faq" className="hover:text-gray-950">FAQ</a>
                    <a href={REPOSITORY_URL} className="hover:text-gray-950">GitHub</a>
                </div>
                <AppButton to={getAppUrl()} className="bg-gray-950 text-white hover:bg-gray-800">
                    <span>Open Folio</span>
                </AppButton>
            </div>
        </div>
    );
};

type StickyNoteProps = PropsWithChildren<{
    color: string;
    className?: string;
    style?: CSSProperties;
}>;

// @description sticky note of the canvas illustration
const StickyNote = (props: StickyNoteProps): JSX.Element => {
    const noteClass = classNames("absolute w-44 md:w-52 p-4 shadow-md font-semibold leading-snug text-gray-900", props.className);
    return (
        <div className={noteClass} style={{...fill(props.color), ...props.style}}>
            {props.children}
        </div>
    );
};

// style of the handlers of the selection
const HANDLER_STYLE: CSSProperties = {
    margin: "-7px",
    borderColor: COLORS.greenDark,
};

// @description wireframe of an app, selected in the canvas illustration
const SelectedWireframe = (props: { style: CSSProperties }): JSX.Element => {
    return (
        <div className="absolute" style={props.style}>
            {/* arrow from the first note to the wireframe, attached to the left side of the wireframe */}
            <svg className="hidden lg:block absolute" width="96" height="64" viewBox="0 0 96 64" style={{top: "24px", right: "100%"}}>
                <path d="M6 12 C 40 4, 70 20, 88 52" fill="none" stroke="#0a0a0a" strokeWidth="3" strokeLinecap="round" />
                <path d="M88 38 L88 52 L76 45" fill="none" stroke="#0a0a0a" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <div className="relative p-2 border-2" style={{borderColor: COLORS.greenDark}}>
                <div className="w-64 md:w-72 bg-white border-2 border-gray-950 rounded-xl overflow-hidden">
                    <div className="flex items-center gap-1 px-3 py-2 border-b-2 border-gray-950">
                        <div className="w-2 h-2 rounded-full bg-gray-300" />
                        <div className="w-2 h-2 rounded-full bg-gray-300" />
                        <div className="w-2 h-2 rounded-full bg-gray-300" />
                    </div>
                    <div className="flex flex-col gap-2 p-4">
                        <div className="font-bold text-lg leading-tight text-gray-950">Plan your week</div>
                        <div className="h-2 w-full rounded-full bg-gray-200" />
                        <div className="h-2 rounded-full bg-gray-200" style={{width: "75%"}} />
                        <div className="grid grid-cols-3 gap-2 mt-2">
                            <div className="h-12 rounded-lg" style={fill(COLORS.greenLight)} />
                            <div className="h-12 rounded-lg" style={fill(COLORS.yellow)} />
                            <div className="h-12 rounded-lg" style={fill(COLORS.pink)} />
                        </div>
                        <div className="mt-2 py-2 rounded-lg text-gray-950 text-sm font-bold text-center" style={fill(COLORS.green)}>Get started</div>
                    </div>
                </div>
                {/* selection handlers */}
                <div className="absolute top-0 left-0 w-3 h-3 bg-white border-2" style={HANDLER_STYLE} />
                <div className="absolute top-0 right-0 w-3 h-3 bg-white border-2" style={HANDLER_STYLE} />
                <div className="absolute bottom-0 left-0 w-3 h-3 bg-white border-2" style={HANDLER_STYLE} />
                <div className="absolute bottom-0 right-0 w-3 h-3 bg-white border-2" style={HANDLER_STYLE} />
            </div>
            <div className="flex justify-center mt-2">
                <div className="px-2 py-1 rounded-md text-white text-xs font-bold" style={fill(COLORS.greenDark)}>304 × 280</div>
            </div>
        </div>
    );
};

// @description pointer of the user in the canvas illustration
const Cursor = (props: { style: CSSProperties }): JSX.Element => {
    return (
        <div className="absolute flex items-start" style={props.style}>
            <svg width="28" height="28" viewBox="0 0 24 24">
                <path d="M3 2 L21 11 L13 13 L9 21 Z" fill="#0a0a0a" stroke="#ffffff" strokeWidth="1.5" strokeLinejoin="round" />
            </svg>
            <div className="mt-5 px-2 py-1 rounded-md bg-gray-950 text-white text-xs font-bold">You</div>
        </div>
    );
};

// @description toolbar of the canvas illustration
const Toolbar = (): JSX.Element => {
    const tools = ["pointer", "hand-move", "pencil", "shapes", "text", "note", "sticker", "image"];
    return (
        <div className="absolute bottom-0 left-0 w-full flex justify-center pb-6">
            <div className="flex items-center gap-1 p-2 rounded-xl bg-white border-1 border-gray-200 shadow-lg">
                {tools.map((tool, index) => (
                    <div key={tool} className={classNames({
                        "items-center justify-center w-10 h-10 rounded-lg text-xl": true,
                        "bg-gray-950 text-white": index === 2,
                        "text-gray-700": index !== 2,
                        "flex": index <= 5,
                        // note: hide the last tools in small screens
                        "hidden md:flex": index > 5,
                    })}>
                        {renderIcon(tool)}
                    </div>
                ))}
            </div>
        </div>
    );
};

// @description illustration of a board, displayed in the hero of the landing
// note: the decorations around the wireframe are only displayed in large screens
const CanvasIllustration = (): JSX.Element => {
    return (
        <div className="relative w-full overflow-hidden rounded-2xl bg-white border-1 border-gray-200 shadow-lg" style={{height: "560px", ...DOTTED_BACKGROUND}}>
            <StickyNote color={COLORS.green} className="hidden lg:block" style={{top: "8%", left: "5%", transform: "rotate(-5deg)"}}>
                <span>Weekend idea: an app to plan meals with friends</span>
            </StickyNote>
            <StickyNote color={COLORS.yellow} className="hidden lg:block" style={{top: "52%", left: "7%", transform: "rotate(4deg)"}}>
                <span>Ask the team for feedback on the onboarding flow</span>
            </StickyNote>
            <SelectedWireframe style={{top: "16%", left: "50%", transform: "translateX(-50%)"}} />
            <Cursor style={{top: "62%", left: "58%"}} />
            {/* shapes */}
            <div className="hidden lg:block absolute w-28 h-28 rounded-full border-2 border-gray-950" style={{...fill(COLORS.pink), top: "10%", right: "8%"}} />
            <div className="hidden lg:block absolute w-24 h-24 rounded-xl border-2 border-gray-950" style={{...fill(COLORS.blue), top: "26%", right: "17%", transform: "rotate(12deg)"}} />
            <div className="hidden lg:block absolute" style={{top: "55%", right: "6%"}}>
                <div className="font-bold text-4xl text-gray-950 tracking-tight">Ship it!</div>
                <svg width="150" height="20" viewBox="0 0 150 20">
                    <path d="M4 12 C 30 2, 50 18, 75 10 S 120 4, 146 12" fill="none" stroke={COLORS.orange} strokeWidth="5" strokeLinecap="round" />
                </svg>
            </div>
            {/* freehand drawing */}
            <svg className="hidden lg:block absolute" width="120" height="80" viewBox="0 0 120 80" style={{bottom: "20%", left: "33%"}}>
                <path d="M6 60 C 20 10, 40 10, 44 40 S 70 70, 80 30 S 110 10, 114 40" fill="none" stroke="#0a0a0a" strokeWidth="4" strokeLinecap="round" />
            </svg>
            <Toolbar />
            <div className="hidden md:flex absolute bottom-0 right-0 m-6 px-3 py-2 rounded-xl bg-white border-1 border-gray-200 text-sm font-bold text-gray-700">
                <span>100%</span>
            </div>
        </div>
    );
};

// marker effect to highlight a text of the hero
const HIGHLIGHT_STYLE: CSSProperties = {
    backgroundImage: `linear-gradient(transparent 58%, ${COLORS.green} 58%)`,
};

// @description hero section of the landing
const Hero = (): JSX.Element => {
    return (
        <div className="w-full max-w-7xl mx-auto px-6 pt-16 md:pt-24 pb-16">
            <div className="flex flex-col items-start gap-6 mb-16">
                <h1 className="max-w-5xl text-6xl md:text-8xl font-semibold tracking-tighter leading-none text-gray-950">
                    <span>A canvas as big as </span>
                    <span style={HIGHLIGHT_STYLE}>your ideas</span>
                    <span>.</span>
                </h1>
                <p className="max-w-2xl text-xl md:text-2xl leading-snug text-gray-600">
                    Sketch ideas, wireframe interfaces and map out flows on an infinite whiteboard.
                    No sign-up, no install: just open it and start drawing.
                </p>
                <div className="flex flex-col md:flex-row items-start md:items-center gap-4 mt-2">
                    <AppButton to={getAppUrl()} className="bg-gray-950 text-white hover:bg-gray-800">
                        <span>Start sketching</span>
                        <div className="flex items-center">{renderIcon("arrow-right")}</div>
                    </AppButton>
                    <a href="#setup" className="inline-flex items-center gap-2 px-6 py-3 rounded-lg font-bold text-lg text-gray-950 border-2 border-gray-950 hover:bg-gray-100">
                        <span>Self-host Folio Studio</span>
                    </a>
                </div>
            </div>
            <CanvasIllustration />
        </div>
    );
};

type SectionProps = PropsWithChildren<{
    id?: string;
    className?: string;
}>;

// @description section of the landing
const Section = (props: SectionProps): JSX.Element => {
    return (
        <section id={props.id} className={classNames("w-full py-16 md:py-24", props.className)}>
            <div className="w-full max-w-7xl mx-auto px-6">
                {props.children}
            </div>
        </section>
    );
};

type SectionHeadingProps = {
    label: string;
    title: ReactNode;
    description?: string;
};

// @description heading of a section
const SectionHeading = (props: SectionHeadingProps): JSX.Element => {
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

type UseCaseProps = {
    icon: string;
    color: string;
    title: string;
    description: string;
};

type IllustrationFrameProps = PropsWithChildren<{
    // height of the frame
    className: string;
    // background color of the frame (gray by default)
    color?: string;
}>;

// @description frame of the illustration of a use case or a feature
// note: all the frames of a section have the same height, so the texts below them are aligned
const IllustrationFrame = (props: IllustrationFrameProps): JSX.Element => {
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

// @description use case of folio: illustration with the icon, and the title and the description below it
const UseCase = (props: UseCaseProps): JSX.Element => {
    return (
        <div className="flex flex-col gap-6 text-gray-950">
            <IllustrationFrame className="h-48" color={props.color}>
                <div className="flex items-center text-6xl text-gray-950">
                    {renderIcon(props.icon)}
                </div>
            </IllustrationFrame>
            <div className="flex flex-col gap-2">
                <div className="text-3xl font-semibold tracking-tight leading-none">{props.title}</div>
                <div className="text-lg leading-snug opacity-80">{props.description}</div>
            </div>
        </div>
    );
};

// @description section with the use cases of folio
const UseCases = (): JSX.Element => {
    return (
        <Section id="use-cases">
            <SectionHeading
                label="Made for thinking"
                title="One canvas. Every kind of idea."
            />
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
                <UseCase
                    icon="note"
                    color={COLORS.green}
                    title="Brainstorm"
                    description="Dump every thought on sticky notes and group them until the idea clicks."
                />
                <UseCase
                    icon="layout"
                    color={COLORS.yellow}
                    title="Wireframe"
                    description="Draft screens and flows in minutes, before opening any design tool."
                />
                <UseCase
                    icon="shapes"
                    color={COLORS.pink}
                    title="Diagram"
                    description="Connect shapes with arrows to explain systems, processes or plans."
                />
                <UseCase
                    icon="presentation"
                    color={COLORS.blue}
                    title="Present"
                    description="Split your story in pages and walk through them with the laser pointer."
                />
            </div>
        </Section>
    );
};

type FeatureProps = PropsWithChildren<{
    title: string;
    description: string;
    className?: string;
}>;

// @description feature of folio: illustration, and the title and the description below it
const Feature = (props: FeatureProps): JSX.Element => {
    const featureClass = classNames(props.className, "flex flex-col gap-6 text-gray-950");
    return (
        <div className={featureClass}>
            <IllustrationFrame className="h-64">
                {props.children}
            </IllustrationFrame>
            <div className="flex flex-col gap-3 max-w-md">
                <div className="text-3xl font-semibold tracking-tight leading-none">{props.title}</div>
                <div className="text-lg leading-snug opacity-80">{props.description}</div>
            </div>
        </div>
    );
};

// @description illustration of the zoom levels of the infinite canvas
// note: it fills the frame of the feature
const ZoomIllustration = (): JSX.Element => {
    return (
        <div className="absolute top-0 left-0 w-full h-full" style={DOTTED_BACKGROUND}>
            <div className="absolute rounded-xl border-2" style={{inset: "8% 14% 28% 14%", borderColor: "#a3a3a3", ...fill(COLORS.yellow)}} />
            <div className="absolute rounded-xl border-2" style={{inset: "18% 26% 38% 26%", borderColor: COLORS.greenDark, ...fill(COLORS.pink)}} />
            <div className="absolute rounded-lg border-2 border-gray-950" style={{inset: "28% 38% 48% 38%", ...fill(COLORS.green)}} />
            <div className="absolute bottom-0 left-0 w-full flex justify-center gap-1 pb-4">
                {["25%", "100%", "400%"].map(zoom => (
                    <div key={zoom} className="px-2 py-1 rounded-md bg-gray-950 text-white text-xs font-bold">{zoom}</div>
                ))}
            </div>
        </div>
    );
};

// @description illustration of the pages of a board
const PagesIllustration = (): JSX.Element => {
    const pages = ["Research", "Wireframes", "Final flow"];
    return (
        <div className="flex flex-col gap-2 w-full max-w-xs">
            {pages.map((page, index) => (
                <div key={page} className={classNames({
                    "flex items-center gap-3 px-4 py-3 rounded-xl border-1 font-bold": true,
                    "bg-gray-950 border-gray-950 text-white": index === 1,
                    "bg-white border-gray-950 text-gray-950": index !== 1,
                })}>
                    <div className="flex items-center text-xl">{renderIcon("files")}</div>
                    <span>{page}</span>
                </div>
            ))}
        </div>
    );
};

// @description illustration of the items of the library
const LibraryIllustration = (): JSX.Element => {
    return (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 w-full">
            <div className="h-20 rounded-xl bg-white border-1 border-gray-950 flex items-center justify-center">
                <div className="w-10 h-10 rounded-full border-2 border-gray-950" style={fill(COLORS.green)} />
            </div>
            <div className="h-20 rounded-xl bg-white border-1 border-gray-950 flex items-center justify-center">
                <div className="w-12 h-8 rounded-md border-2 border-gray-950" style={fill(COLORS.blue)} />
            </div>
            <div className="h-20 rounded-xl bg-white border-1 border-gray-950 flex items-center justify-center text-3xl text-gray-950">
                {renderIcon("star")}
            </div>
            <div className="h-20 rounded-xl bg-white border-1 border-gray-950 flex items-center justify-center">
                <div className="px-3 py-1 rounded-full bg-gray-950 text-white text-xs font-bold">Button</div>
            </div>
        </div>
    );
};

// @description illustration of a board saved in the browser
const PrivacyIllustration = (): JSX.Element => {
    return (
        <div className="w-full max-w-xs bg-white border-1 border-gray-950 rounded-xl overflow-hidden">
            <div className="flex items-center gap-2 px-3 py-2 border-b-1 border-gray-950">
                <div className="w-2 h-2 rounded-full bg-gray-300" />
                <div className="w-2 h-2 rounded-full bg-gray-300" />
                <div className="w-2 h-2 rounded-full bg-gray-300" />
                <div className="flex items-center gap-1 ml-2 px-2 py-1 rounded-md bg-gray-100 text-xs font-bold text-gray-950">
                    <div className="flex items-center">{renderIcon("lock")}</div>
                    <span>folio.josemi.xyz</span>
                </div>
            </div>
            <div className="flex items-center gap-3 p-4">
                <div className="flex items-center justify-center w-12 h-12 rounded-lg bg-gray-950 text-white text-2xl">
                    {renderIcon("lock")}
                </div>
                <div className="flex flex-col">
                    <div className="font-bold text-gray-950">Saved on this device</div>
                    <div className="text-sm text-gray-600">No account. No tracking.</div>
                </div>
            </div>
        </div>
    );
};

// @description illustration of a board exported to other formats
const ExportIllustration = (): JSX.Element => {
    return (
        <div className="flex items-center gap-4">
            <div className="flex flex-col items-center justify-center gap-2 w-24 h-28 rounded-lg bg-white border-1 border-gray-950 text-gray-950">
                <div className="flex items-center text-4xl">{renderIcon("file")}</div>
                <div className="text-xs font-bold">board.folio</div>
            </div>
            <div className="flex items-center text-2xl text-gray-950">{renderIcon("arrow-right")}</div>
            <div className="flex flex-col gap-2">
                {["PNG", "SVG", "JSON"].map(format => (
                    <div key={format} className="w-20 py-2 rounded-lg bg-white border-1 border-gray-950 text-center text-gray-950 font-bold">{format}</div>
                ))}
            </div>
        </div>
    );
};

// @description list of the tools of the editor
const ToolsList = (): JSX.Element => {
    const tools = [
        ["shapes", "Shapes"],
        ["arrow-right", "Arrows and lines"],
        ["pencil", "Freehand drawing"],
        ["text", "Text"],
        ["note", "Sticky notes"],
        ["sticker", "Stickers"],
        ["image", "Images"],
        ["laser-pointer", "Laser pointer"],
    ];
    return (
        <div className="flex flex-wrap justify-center gap-2">
            {tools.map(([icon, name]) => (
                <div key={name} className="flex items-center gap-2 px-4 py-2 rounded-full bg-white border-1 border-gray-950 font-bold text-gray-950">
                    <div className="flex items-center text-lg">{renderIcon(icon)}</div>
                    <span>{name}</span>
                </div>
            ))}
        </div>
    );
};

// @description section with the features of folio
const Features = (): JSX.Element => {
    return (
        <Section id="features">
            <SectionHeading
                label="Features"
                title="Everything you need. Nothing you don't."
                description="Folio stays out of your way, so you can focus on the idea instead of the tool."
            />
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-16">
                <Feature
                    title="An infinite canvas."
                    description="No borders and no fixed sizes. Pan and zoom freely on a canvas that grows with your ideas, however big they get."
                    className="lg:col-span-2"
                >
                    <ZoomIllustration />
                </Feature>
                <Feature
                    title="Private by design."
                    description="No accounts and no tracking. Your boards live in your browser, or on your own server with Folio Studio."
                >
                    <PrivacyIllustration />
                </Feature>
                <Feature
                    title="Pages to stay organized."
                    description="Split a project in stages inside the same board and jump between them in one click."
                    >
                    <PagesIllustration />
                </Feature>
                <Feature
                    title="Your own library."
                    description="Save the shapes and components you use the most, and drop them into any board. Your personal design kit, always at hand."
                    className="lg:col-span-2"
                >
                    <LibraryIllustration />
                </Feature>
                <Feature
                    title="All the tools, none of the clutter."
                    description="A small set of tools that covers everything, from a quick doodle to a detailed diagram."
                    className="lg:col-span-2"
                >
                    <ToolsList />
                </Feature>
                <Feature
                    title="Take it anywhere."
                    description="Export your work as PNG or SVG, or save the whole board in a file to open it again later."
                >
                    <ExportIllustration />
                </Feature>
            </div>
        </Section>
    );
};

type SetupLinkProps = PropsWithChildren<{
    href: string;
    className?: string;
}>;

// @description external link displayed in the setup cards
const SetupLink = (props: SetupLinkProps): JSX.Element => {
    return (
        <a href={props.href} className={classNames("inline-flex items-center gap-2 px-5 py-3 rounded-lg font-bold", props.className)}>
            {props.children}
        </a>
    );
};

// @description section to choose between folio lite and folio studio
const Setup = (): JSX.Element => {
    return (
        <Section id="setup">
            <SectionHeading
                label="Get started"
                title="Two ways to use Folio."
                description="Start sketching right now in your browser, or run your own Folio on your server."
            />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="flex flex-col justify-between gap-12 p-8 md:p-12 rounded-2xl border-1 border-gray-950 text-gray-950">
                    <div className="flex flex-col gap-4">
                        <div className="flex items-center justify-center w-14 h-14 rounded-xl bg-gray-950 text-white text-3xl">
                            {renderIcon("bolt")}
                        </div>
                        <div className="text-4xl md:text-5xl font-semibold tracking-tighter leading-none">Folio Lite</div>
                        <div className="text-lg leading-snug opacity-80">
                            Open it and start drawing. Nothing to install and no account to create:
                            your work is saved in your browser, on your device.
                        </div>
                    </div>
                    <div className="flex">
                        <AppButton to={getAppUrl()} className="bg-gray-950 text-white hover:bg-gray-800">
                            <span>Start sketching</span>
                            <div className="flex items-center">{renderIcon("arrow-right")}</div>
                        </AppButton>
                    </div>
                </div>
                <div className="flex flex-col justify-between gap-12 p-8 md:p-12 rounded-2xl bg-gray-950 text-white">
                    <div className="flex flex-col gap-4">
                        <div className="flex items-center justify-center w-14 h-14 rounded-xl bg-white text-gray-950 text-3xl">
                            {renderIcon("server")}
                        </div>
                        <div className="text-4xl md:text-5xl font-semibold tracking-tighter leading-none">Folio Studio</div>
                        <div className="text-lg leading-snug opacity-80">
                            The self-hosted version of Folio. Run it with Docker on your laptop, a Raspberry Pi
                            or any server, and keep all your boards in one place, fully under your control.
                        </div>
                        <div className="w-full overflow-x-auto px-4 py-3 rounded-lg bg-gray-800 font-mono text-sm whitespace-nowrap">
                            <span className="text-gray-400">$ </span>
                            <span>{STUDIO_COMMAND}</span>
                        </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        <SetupLink href={STUDIO_IMAGE_URL} className="bg-white text-gray-950 hover:bg-gray-200">
                            <span>Install Studio</span>
                        </SetupLink>
                        <SetupLink href={DOCS_URL} className="text-white border-2 border-white hover:bg-gray-800">
                            <span>Read the docs</span>
                        </SetupLink>
                    </div>
                </div>
            </div>
        </Section>
    );
};

// questions of the faq section
const QUESTIONS = [
    {
        question: "Is Folio free?",
        answer: "Yes. Folio is free and open source. Folio Lite runs in your browser at no cost, and Folio Studio is free too: you only pay for the server where you decide to run it.",
    },
    {
        question: "Do I need an account?",
        answer: "No. Folio Lite works without any sign-up: open it and start drawing. Folio Studio runs on your own server, so there is no central account either.",
    },
    {
        question: "Where are my boards stored?",
        answer: "Folio Lite saves everything in the storage of your browser, and nothing is sent to any server. Folio Studio saves your boards on the machine where you run it.",
    },
    {
        question: "What is the difference between Folio Lite and Folio Studio?",
        answer: "Folio Lite is the fastest way to sketch: it runs in your browser with nothing to set up. Folio Studio is the self-hosted version: you run it with Docker and manage all your boards from one place.",
    },
    {
        question: "Can I move my boards between Lite and Studio?",
        answer: "Yes. Save your board as a file from one version and import it in the other one. The format is the same in both versions.",
    },
    {
        question: "Can I contribute to Folio?",
        answer: "Of course. The code is available on GitHub: report bugs, suggest new features or open a pull request.",
    },
];

// @description frequently asked questions
// note: questions use the native details element, so they work without javascript
const Faq = (): JSX.Element => {
    return (
        <Section id="faq">
            <div className="grid grid-cols-1 lg:grid-cols-3 lg:gap-12">
                <SectionHeading
                    label="FAQ"
                    title="Questions?"
                    description="Everything you need to know before drawing your first board."
                />
                <div className="lg:col-span-2 flex flex-col">
                    {QUESTIONS.map(item => (
                        <details key={item.question} className="border-b-1 border-gray-950 py-6">
                            <summary className="flex items-center justify-between gap-4 cursor-pointer text-xl md:text-2xl font-bold text-gray-950 list-none">
                                <span>{item.question}</span>
                                <div className="flex items-center text-2xl text-gray-500">{renderIcon("plus")}</div>
                            </summary>
                            <p className="pt-4 text-lg leading-relaxed text-gray-600">{item.answer}</p>
                        </details>
                    ))}
                </div>
            </div>
        </Section>
    );
};

// @description final call to action of the landing
const CallToAction = (): JSX.Element => {
    return (
        <div className="w-full max-w-7xl mx-auto px-6 py-16">
            <div className="flex flex-col items-center text-center gap-8 px-6 py-24 text-gray-950">
                <h2 className="max-w-4xl text-4xl md:text-6xl font-semibold tracking-tighter leading-none">
                    Your next big idea starts on a blank canvas.
                </h2>
                <AppButton to={getAppUrl()} className="bg-gray-950 text-white hover:bg-gray-800">
                    <span>Open Folio</span>
                    <div className="flex items-center">{renderIcon("arrow-right")}</div>
                </AppButton>
            </div>
        </div>
    );
};

type FooterLinksProps = {
    title: string;
    links: [string, string][];
};

// @description column of links of the footer
const FooterLinks = (props: FooterLinksProps): JSX.Element => {
    return (
        <div className="flex flex-col gap-3">
            <div className="text-xs font-bold uppercase tracking-widest text-gray-400">{props.title}</div>
            {props.links.map(([name, url]) => (
                <a key={name} href={url} className="text-sm font-medium text-white hover:underline">{name}</a>
            ))}
        </div>
    );
};

// @description footer of the landing
const Footer = (): JSX.Element => {
    return (
        <footer className="w-full bg-gray-950 text-white">
            <div className="w-full max-w-7xl mx-auto px-6 pt-16 pb-24 flex flex-col md:flex-row gap-12 justify-between">
                <div className="flex flex-col gap-4">
                    <Logo />
                    <div className="text-sm text-gray-400">
                        <span>Made by </span>
                        <a href="https://www.josemi.xyz" className="font-bold text-white hover:underline">Josemi</a>
                        <span> in Valencia, Spain.</span>
                    </div>
                </div>
                <div className="grid grid-cols-2 gap-12 md:gap-16">
                    <FooterLinks title="Product" links={[
                        ["Open Folio", getAppUrl()],
                        ["Folio Studio", "#setup"],
                        ["Documentation", DOCS_URL],
                    ]} />
                    <FooterLinks title="Project" links={[
                        ["GitHub", REPOSITORY_URL],
                        ["Releases", RELEASES_URL],
                        ["Report a bug", ISSUES_URL],
                    ]} />
                </div>
            </div>
        </footer>
    );
};

// @description landing module: public page of folio, prerendered at build time for SEO
export const LandingModule = (): JSX.Element => {
    return (
        <div className="w-full min-h-screen bg-white text-gray-950" style={LANDING_FONT}>
            <Navbar />
            <Hero />
            <UseCases />
            <Features />
            <Setup />
            <Faq />
            <CallToAction />
            <Footer />
        </div>
    );
};

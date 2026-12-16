import { Logo } from "./navbar.tsx";
import { DOCS_URL, ISSUES_URL, RELEASES_URL, REPOSITORY_URL } from "./links.ts";
import { getAppUrl, getModuleUrl } from "../../lib/modules.ts";
import type { JSX } from "react";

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

// @description footer of the public pages
export const Footer = (): JSX.Element => {
    // note: the section about folio studio is in the landing
    const studioUrl = getModuleUrl("landing", "setup") || DOCS_URL;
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
                        ["Folio Studio", studioUrl],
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

import { Fragment } from "react";
import { renderIcon } from "mochicons/react";
import changelog from "../../CHANGELOG.md";
import { ConnectionGuardian } from "../connection.tsx";
import { Loading } from "../loading.jsx";
import { SitePage } from "../site/page.tsx";
import { Navbar } from "../site/navbar.tsx";
import { Footer } from "../site/footer.tsx";
import { Section, SectionHeading, IllustrationFrame } from "../site/section.tsx";
import { CHANGELOG_URL, RELEASES_URL, REPOSITORY_URL } from "../site/links.ts";
import { useStorage } from "../../contexts/storage.tsx";
import { Link } from "../../contexts/router.tsx";
import { parseChangelog } from "../../lib/changelog.ts";
import { getModuleDocument } from "../../lib/home.ts";
import { PRODUCTS } from "../../lib/products.ts";
import { getModules, getPathUrl } from "../../lib/modules.ts";
import { getRelativeTimeString } from "../../lib/utils/dates.ts";
import type { JSX, ReactNode } from "react";
import type { ChangelogBlock, ChangelogInline } from "../../lib/changelog.ts";
import type { Product } from "../../lib/products.ts";
import type { ModuleType, ProfileModule } from "../../lib/types/profile.ts";

// releases of folio, with the latest first
const RELEASES = parseChangelog(changelog);

// number of previous releases displayed below the latest one
const PREVIOUS_RELEASES = 3;

type DocumentCardProps = {
    module: ProfileModule;
    product: Product;
};

// @description card to open the document of a module
const DocumentCard = (props: DocumentCardProps): JSX.Element => {
    const storage = useStorage();
    const entry = getModuleDocument(props.module, storage.documents);
    const updatedAt = entry?.metadata?.updated_at;
    return (
        <Link to={getPathUrl(props.module.path)} className="group flex flex-col gap-6 text-gray-950">
            <IllustrationFrame className="h-64" color={props.product.iconBackground}>
                <div className="flex items-center" style={{fontSize: "6rem", color: props.product.iconForeground}}>
                    {renderIcon(props.product.icon)}
                </div>
            </IllustrationFrame>
            <div className="flex flex-col gap-2">
                <div className="flex items-center gap-2 text-3xl font-semibold tracking-tight leading-none">
                    <span className="group-hover:underline">{props.product.title}</span>
                    <div className="flex items-center text-2xl">{renderIcon("arrow-right")}</div>
                </div>
                <div className="text-lg leading-snug opacity-80">{props.product.description}</div>
                <div className="text-sm font-bold text-gray-500">
                    {updatedAt ? `Edited ${getRelativeTimeString(updatedAt)}` : "Not started yet"}
                </div>
            </div>
        </Link>
    );
};

// @description documents that the user can open, one for each product enabled in the profile
const Documents = (): JSX.Element => {
    const storage = useStorage();
    const modules = Object.keys(PRODUCTS).flatMap(type => getModules(type as ModuleType));
    return (
        <Section>
            <SectionHeading
                label="Welcome to Folio"
                title="What will you create today?"
            />
            {!storage.ready && (
                <Loading className="w-full h-64" />
            )}
            {storage.ready && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                    {modules.map(module => (
                        <DocumentCard
                            key={module.path}
                            module={module}
                            product={PRODUCTS[module.type] as Product}
                        />
                    ))}
                </div>
            )}
        </Section>
    );
};

// @description render a text of the changelog with its inline styles
const renderInline = (content: ChangelogInline[]): ReactNode[] => {
    return content.map((item, index) => {
        if (item.type === "bold") {
            return <strong key={index} className="font-bold text-gray-950">{item.text}</strong>;
        }
        if (item.type === "italic") {
            return <em key={index}>{item.text}</em>;
        }
        if (item.type === "code") {
            return <code key={index} className="px-1 rounded-md bg-gray-100 font-mono text-base">{item.text}</code>;
        }
        if (item.type === "link") {
            return <a key={index} href={item.url} className="font-bold text-gray-950 underline">{item.text}</a>;
        }
        return <Fragment key={index}>{item.text}</Fragment>;
    });
};

// @description paragraphs and lists of a release of the changelog
const ChangelogBlocks = (props: { blocks: ChangelogBlock[] }): JSX.Element => {
    return (
        <Fragment>
            {props.blocks.map((block, index) => (
                <Fragment key={index}>
                    {block.type === "paragraph" && (
                        <p className="text-lg leading-relaxed text-gray-600">{renderInline(block.content)}</p>
                    )}
                    {block.type === "list" && (
                        <ul className="pl-6 text-lg leading-relaxed text-gray-600" style={{listStyleType: "disc"}}>
                            {block.items.map((item, itemIndex) => (
                                <li key={itemIndex}>{renderInline(item)}</li>
                            ))}
                        </ul>
                    )}
                </Fragment>
            ))}
        </Fragment>
    );
};

// @description latest changes of folio, read from the changelog
const WhatsNew = (): JSX.Element | null => {
    const latest = RELEASES[0];
    if (!latest) {
        return null;
    }
    return (
        <Section id="whats-new">
            <div className="grid grid-cols-1 lg:grid-cols-3 lg:gap-12">
                <SectionHeading
                    label="What's new"
                    title={latest.title || latest.version}
                    description={`${latest.version} · ${latest.date}`}
                />
                <div className="lg:col-span-2 flex flex-col gap-6">
                    <ChangelogBlocks blocks={latest.blocks} />
                    {latest.sections.map(section => (
                        <div key={section.title} className="flex flex-col gap-3 pt-6 border-t-1 border-gray-950">
                            <div className="text-2xl font-bold text-gray-950">{section.title}</div>
                            <ChangelogBlocks blocks={section.blocks} />
                        </div>
                    ))}
                    <div className="flex flex-col mt-12">
                        <div className="text-sm font-bold uppercase tracking-widest text-gray-500 mb-2">Previous releases</div>
                        {RELEASES.slice(1, 1 + PREVIOUS_RELEASES).map(release => (
                            <a key={release.version} href={`${RELEASES_URL}/tag/${release.version}`} className="flex items-center justify-between gap-4 py-4 border-b-1 border-gray-950 hover:underline">
                                <span className="text-xl font-bold text-gray-950">{release.title || release.version}</span>
                                <span className="shrink-0 text-sm font-bold text-gray-500">{release.version} · {release.date}</span>
                            </a>
                        ))}
                        <a href={CHANGELOG_URL} className="inline-flex items-center gap-2 mt-6 font-bold text-gray-950 hover:underline">
                            <span>See the full changelog</span>
                            <div className="flex items-center">{renderIcon("arrow-right")}</div>
                        </a>
                    </div>
                </div>
            </div>
        </Section>
    );
};

// @description home module: start page of the app, with the documents of the user and the latest changes
export const HomeModule = (): JSX.Element => {
    return (
        <ConnectionGuardian>
            <SitePage>
                <Navbar
                    right={(
                        <Fragment>
                            <a href="#whats-new" className="hidden md:block font-medium text-gray-700 hover:text-gray-950">What's new</a>
                            <a href={REPOSITORY_URL} className="font-medium text-gray-700 hover:text-gray-950">GitHub</a>
                        </Fragment>
                    )}
                />
                <Documents />
                <WhatsNew />
                <Footer />
            </SitePage>
        </ConnectionGuardian>
    );
};

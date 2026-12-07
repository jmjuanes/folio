import { Layout } from "../layout.tsx";
import { Link } from "../../contexts/router.tsx";
import { getModuleUrl } from "../../lib/modules.ts";
import type { JSX } from "react";

// @description landing module
// note: this is only a placeholder to test the prerendering, the design will be done later
export const LandingModule = (): JSX.Element => {
    // link to open the app: the files module if it is enabled, or the board
    const appUrl = getModuleUrl("files") || getModuleUrl("board");
    return (
        <Layout>
            <div className="w-full max-w-3xl mx-auto px-6 py-24">
                <h1 className="text-5xl font-bold text-gray-950 mb-4">A minimal digital whiteboard</h1>
                <p className="text-lg text-gray-700 mb-8">
                    Folio is a digital whiteboard for sketching and prototyping.
                </p>
                {appUrl && (
                    <Link to={appUrl} className="inline-flex px-4 py-2 rounded-md bg-gray-950 text-white font-medium">
                        <span>Open Folio</span>
                    </Link>
                )}
            </div>
        </Layout>
    );
};

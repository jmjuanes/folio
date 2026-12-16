import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import webpack from "webpack";
import TerserPlugin from "terser-webpack-plugin";
import CopyWebpackPlugin from "copy-webpack-plugin";
import HtmlWebpackPlugin from "html-webpack-plugin";
import { createServer } from "./scripts/webpack-server.js";
import statusRules from "./scripts/__stubs/status.js";
import authenticationRules from "./scripts/__stubs/authentication.js";
import storageRules from "./scripts/__stubs/storage.js";
import pkg from "./package.json" with {type: "json"};

// profile to build, provided with the FOLIO_PROFILE env variable
const profilePath = resolve(`./profiles/${process.env.FOLIO_PROFILE || "development"}.ts`);
const profile = (await import(profilePath)).default;

// get the html file of a module from its path: "/" -> "index.html", "/board" -> "board.html"
const getModuleFilename = path => {
    return path === "/" ? "index.html" : path.replace(/^\//, "") + ".html";
};

// check that the modules of the profile are valid
// note: the same type can be used in more than one module, but each path must be unique
const validateModules = modules => {
    const paths = modules.map(module => module.path);
    paths.forEach(path => {
        if (!/^\/[a-z0-9-]*$/.test(path)) {
            throw new Error(`Invalid module path '${path}': it must be '/' or '/<name>'`);
        }
    });
    if (!paths.includes("/")) {
        throw new Error(`No main module found in profile: one module must have the path '/'`);
    }
    if (new Set(paths).size !== paths.length) {
        throw new Error(`Duplicated module paths in profile`);
    }
    modules.forEach(module => {
        if (!existsSync(resolve(`components/modules/${module.type}.tsx`))) {
            throw new Error(`Module '${module.type}' not found: file 'components/modules/${module.type}.tsx' does not exist`);
        }
    });
};

// check that the links of the sidebar point to modules of the profile
const validateSidebarLinks = (links, modules) => {
    (links || []).forEach(link => {
        if (!modules.some(module => module.path === link.path)) {
            throw new Error(`Invalid sidebar link '${link.name}': no module found with the path '${link.path}'`);
        }
    });
};

validateModules(profile.modules);
validateSidebarLinks(profile.config?.["sidebar.links"], profile.modules);

// resolve options shared by the app and the prerender builds
const resolveConfig = {
    alias: {
        "@profile": profilePath,
    },
    extensions: [".tsx", ".ts", ".js", ".jsx"],
};

// loaders shared by the app and the prerender builds
const moduleConfig = {
    rules: [
        {
            test: /\.(j|t)sx?$/,
            include: [
                resolve("."),
            ],
            exclude: /(node_modules|www)/,
            loader: "babel-loader",
            options: {
                presets: [
                    "@babel/preset-env", 
                    [
                        "@babel/preset-react",
                        {
                            runtime: "automatic",
                        },
                    ],
                    "@babel/preset-typescript",
                ],
                plugins: [
                    "@babel/plugin-transform-runtime",
                    // path.resolve("scripts/babel-plugin-obfuscate-classnames.js"),
                ],
            },
        },
        {
            test: /\.(png|jpg|jpeg|svg)$/,
            type: "asset/inline",
        },
        // markdown files are imported as text (for example, the changelog displayed in the home)
        {
            test: /\.md$/,
            type: "asset/source",
        },
        // {
        //     test: /\.css$/,
        //     use: [
        //         "style-loader",
        //         {
        //             loader: "css-loader",
        //             options: {
        //                 modules: {
        //                     localIdentName: "[name]__[local]___[hash:base64:5]",
        //                 },
        //             },
        //         },
        //     ],
        // },
    ],
};

// variables replaced in the code of the app and the prerender builds
const createDefinePlugin = () => {
    return new webpack.DefinePlugin({
        "process.env.VERSION": JSON.stringify(pkg.version),
        "process.env.URL_REPOSITORY": JSON.stringify(pkg.repository),
        "process.env.URL_ISSUES": JSON.stringify(pkg.bugs),
        "process.env.URL_HOMEPAGE": JSON.stringify(pkg.homepage),
    });
};

// prerender build: bundles the app for node in one single file, so we can render the html
// of each module at build time and include it in the html files of the app build
const prerenderPath = resolve(".cache/prerender");
const prerenderConfig = {
    name: "prerender",
    mode: process.env.NODE_ENV || "development",
    target: "node",
    entry: {
        prerender: resolve("prerender.tsx"),
    },
    output: {
        path: prerenderPath,
        filename: "prerender.cjs",
        clean: true,
        library: {
            type: "commonjs2",
        },
    },
    resolve: resolveConfig,
    module: moduleConfig,
    optimization: {
        minimize: false,
    },
    plugins: [
        createDefinePlugin(),
        // include the lazy modules in the same file
        new webpack.optimize.LimitChunkCountPlugin({
            maxChunks: 1,
        }),
    ],
};

// load the prerender build
const loadPrerender = () => {
    const require = createRequire(import.meta.url);
    const file = resolve(prerenderPath, "prerender.cjs");
    delete require.cache[file]; // make sure that we use the latest build in watch mode
    return require(file);
};

// escape the special characters of a value included in the html
const escapeHtml = value => {
    return String(value).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
};

// generate the <title> and the meta tags of the page from the metadata of the module
const renderHead = metadata => {
    const tags = [
        `<title>${escapeHtml(metadata.title)}</title>`,
        `<meta property="og:type" content="website">`,
        `<meta property="og:title" content="${escapeHtml(metadata.title)}">`,
        `<meta name="twitter:card" content="${metadata.image ? "summary_large_image" : "summary"}">`,
    ];
    if (metadata.description) {
        tags.push(`<meta name="description" content="${escapeHtml(metadata.description)}">`);
        tags.push(`<meta property="og:description" content="${escapeHtml(metadata.description)}">`);
    }
    if (metadata.url) {
        tags.push(`<link rel="canonical" href="${escapeHtml(metadata.url)}">`);
        tags.push(`<meta property="og:url" content="${escapeHtml(metadata.url)}">`);
    }
    if (metadata.image) {
        tags.push(`<meta property="og:image" content="${escapeHtml(metadata.image)}">`);
    }
    return tags.map(tag => `    ${tag}\n`).join("");
};

// generate the html file of the given module, with the metadata in the <head> and the
// prerendered content in the root element
const renderTemplate = async module => {
    const template = await readFile(resolve("template.html"), "utf8");
    const prerender = loadPrerender();
    const content = await prerender.render(module.path);
    return template
        .replace(`</head>`, `${renderHead(prerender.getMetadata(module.path))}</head>`)
        .replace(`<div id="root"></div>`, `<div id="root">${content}</div>`);
};

const appConfig = {
    name: "app",
    // wait until the prerender build is finished, as it is used to generate the html files
    dependencies: [
        "prerender"
    ],
    mode: process.env.NODE_ENV || "development",
    target: "web",
    // one single entry for all modules: each module is loaded in a separate chunk
    entry: {
        app: resolve("app.tsx"),
    },
    // entry: {
    //     "folio-react": {
    //         import: path.resolve("folio-react/index.jsx"),
    //         filename: "folio-react/folio.js",
    //         layer: "folio-react",
    //     },
    // },
    output: {
        path: resolve("www"),
        publicPath: "./",
        clean: true,
        filename: "[name].[contenthash].js",
        chunkFilename: "[name].[contenthash].chunk.js",
    },
    // output: {
    //     path: path.resolve("."),
    //     publicPath: "./",
    //     clean: false,
    //     library: {
    //         type: "module",
    //     },
    // },
    resolve: resolveConfig,
    optimization: {
        minimize: true,
        minimizer: [
            new TerserPlugin({
                extractComments: false,
            }),
        ],
        splitChunks: {
            chunks: "all",
        },
    },
    // experiments: {
    //     layers: true,
    //     outputModule: true,
    // },
    // externals: {
    //     byLayer: {
    //         "folio-react": {
    //             "react": "react",
    //             "react-dom": "react-dom",
    //             "react-dom/server": "react-dom/server",
    //         },
    //     },
    // },
    devServer: {
        hot: false,
        static: {
            directory: resolve("www"),
            staticOptions: {
                extensions: ["html"],
            },
        },
        historyApiFallback: {
            rewrites: [
                { from: /^\/$/, to: "index.html" },
            ],
        },
        setupMiddlewares: createServer([
            ...statusRules,
            ...authenticationRules,
            ...storageRules,
        ]),
        devMiddleware: {
            writeToDisk: true,
        },
    },
    module: moduleConfig,
    plugins: [
        new webpack.ProgressPlugin(),
        createDefinePlugin(),
        new CopyWebpackPlugin({
            patterns: [
                {
                    from: resolve("./node_modules/lowcss/low.css"),
                    to: "low.css",
                },
                {
                    from: resolve("./resources/favicon-32x32.png"),
                    to: "favicon.png",
                },
                {
                    from: resolve("./resources/og.png"),
                    to: "og.png",
                },
                // redirects of folio lite, that is deployed in cloudflare pages (folio.josemi.xyz)
                ...(process.env.FOLIO_PROFILE === "lite" ? [{ from: resolve("./_redirects"), to: "_redirects" }] : []),
            ],
        }),
        // one html file for each module of the profile, so each module can be opened directly
        // all files load the same app, that renders the module of the current url
        ...profile.modules.map(module => {
            return new HtmlWebpackPlugin({
                templateContent: () => renderTemplate(module),
                filename: getModuleFilename(module.path),
                chunks: ["app"],
                // note: the html can not be minified, as it would remove the comments and
                // whitespaces that react needs to hydrate the prerendered content
                minify: false,
            });
        }),
    ],
};

export default [prerenderConfig, appConfig];

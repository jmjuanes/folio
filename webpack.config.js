import { readFile } from "node:fs/promises";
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

// escape the special characters of a value included in the html
const escapeHtml = value => {
    return String(value).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
};

// get the metadata of the page from the "site.*" keys of the config of the profile
const getMetadata = config => {
    // note: make sure that the url ends with a slash, so relative paths are resolved inside it
    const url = config["site.url"]?.replace(/\/?$/, "/");
    return {
        title: config["site.title"] || "Folio",
        description: config["site.description"],
        url: url,
        image: url && config["site.image"] ? new URL(config["site.image"], url).href : undefined,
    };
};

// generate the <title> and the meta tags of the page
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

// generate the html file of the app, with the metadata in the <head>
const renderTemplate = async () => {
    const template = await readFile(resolve("template.html"), "utf8");
    return template.replace(`</head>`, `${renderHead(getMetadata(profile.config || {}))}</head>`);
};

export default {
    name: "app",
    mode: process.env.NODE_ENV || "development",
    target: "web",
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
    resolve: {
        alias: {
            "@profile": profilePath,
        },
        extensions: [".tsx", ".ts", ".js", ".jsx"],
    },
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
    module: {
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
    },
    plugins: [
        new webpack.ProgressPlugin(),
        new webpack.DefinePlugin({
            "process.env.VERSION": JSON.stringify(pkg.version),
            "process.env.URL_REPOSITORY": JSON.stringify(pkg.repository),
            "process.env.URL_ISSUES": JSON.stringify(pkg.bugs),
            "process.env.URL_HOMEPAGE": JSON.stringify(pkg.homepage),
        }),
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
        new HtmlWebpackPlugin({
            templateContent: () => renderTemplate(),
            filename: "index.html",
            chunks: [
                "app",
            ],
        }),
    ],
};

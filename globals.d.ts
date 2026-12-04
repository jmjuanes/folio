// variables replaced by webpack.DefinePlugin at build time
declare const process: {
    env: Record<string, string>;
};

// images are inlined by webpack as data urls
declare module "*.svg" {
    const content: string;
    export default content;
}

// external links of the public pages
export const REPOSITORY_URL = process.env.URL_REPOSITORY as string;
export const ISSUES_URL = process.env.URL_ISSUES as string;
export const RELEASES_URL = `${REPOSITORY_URL}/releases`;
export const CHANGELOG_URL = `${REPOSITORY_URL}/blob/main/CHANGELOG.md`;
// note: the documentation is written in markdown files in the docs folder of the repository
export const DOCS_URL = `${REPOSITORY_URL}/tree/main/docs`;

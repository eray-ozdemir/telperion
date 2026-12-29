import type { Library } from './libraries';
import { libraryKinds } from './library-kinds';

export const REPO_URL = 'https://github.com/telperiontech/telperion';

/** Library source folder (and README) in the monorepo */
export const sourceUrl = ({ type, packageName }: Library) => `${REPO_URL}/tree/main/${libraryKinds[type].folder}/${packageName}`;

/** Where its versions are published: npm, GHCR or the repo's releases */
export const registryUrl = (library: Library) => libraryKinds[library.type].registry.url(library);

/** One-line install, pull or `uses:` line shown on cards */
export const installCommand = ({ type, name, reference = name }: Library) => libraryKinds[type].install.code(reference);

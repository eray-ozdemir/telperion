import type { ReactNode } from 'react';
import { OSW_SLOTS } from '@osw/core';
import { ExternalLink, Icon, ShellSlot } from '@osw/react';
import { ghcrUrl, npmUrl } from '../meta';

export interface DocsNavProps {
	/** Short library name shown next to the logo, e.g. `paintlet` */
	name: string;
	version: string;
	/** Landing page of the remote */
	homeHref: string;
	/** Source folder on GitHub */
	sourceUrl: string;
	packageName: string;
	/** GHCR image (`owner/name`) of a docker library: links to its registry page instead of npm */
	image?: string;
	/** Extra links placed before the GitHub / npm icons (style them with `navLinkClass`) */
	links?: ReactNode;
}

const iconLink = 'grid shrink-0 place-items-center size-9 rounded-lg text-neutral-660 hover:text-neutral-900 hover:bg-neutral-20 transition-colors';

/** Text link styling for the `links` slot */
export const navLinkClass =
	'mr-1 hidden items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium text-neutral-660 transition-colors hover:bg-neutral-20 hover:text-neutral-900 sm:inline-flex';

/**
 * Fills the shell header: the library name and version next to the logo, and the
 * remote's links with its GitHub / npm icons on the right.
 */
export function DocsNav({ name, version, homeHref, sourceUrl, packageName, image, links }: DocsNavProps) {
	return (
		<>
			<ShellSlot name={OSW_SLOTS.headerContext}>
				<span aria-hidden="true" className="text-neutral-80">/</span>
				{/* One line high: on a narrow screen the version wraps out of sight when it does not fit next to the name */}
				<a href={homeHref} className="flex h-6 min-w-0 flex-wrap items-center gap-x-2 overflow-hidden font-mono text-sm font-semibold text-neutral-900">
					<span className="max-w-full truncate leading-6">{name}</span>
					<span className="rounded-full border border-primary-150 bg-primary-70 px-2 py-0.5 font-sans text-xs font-medium text-primary-710">
						v{version}
					</span>
				</a>
			</ShellSlot>

			<ShellSlot name={OSW_SLOTS.headerActions}>
				{links}
				<ExternalLink href={sourceUrl} className={iconLink} aria-label="Source on GitHub" title="GitHub">
					<Icon brand="github" size={18} />
				</ExternalLink>
				{image ? (
					<ExternalLink href={ghcrUrl(image)} className={iconLink} aria-label="Image on GitHub Container Registry" title="ghcr.io">
						<Icon brand="docker" size={18} />
					</ExternalLink>
				) : (
					<ExternalLink href={npmUrl(packageName)} className={iconLink} aria-label="Package on npm" title="npm">
						<Icon brand="npm" size={18} />
					</ExternalLink>
				)}
			</ShellSlot>
		</>
	);
}

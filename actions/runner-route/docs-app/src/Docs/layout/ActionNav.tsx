import { OSW_SLOTS } from '@osw/core';
import { ExternalLink, Icon, ShellSlot } from '@osw/react';
import { model } from '../model';
import { homePath, SOURCE_URL } from '../routing';

/**
 * Fills the shell header like `DocsNav` of `@osw/docs`, which always links to npm or ghcr.io:
 * an action is in neither, its tag in the repository is the release.
 */
export function ActionNav() {
	return (
		<>
			<ShellSlot name={OSW_SLOTS.headerContext}>
				<span aria-hidden="true" className="text-neutral-80">/</span>
				<a href={homePath()} className="flex min-w-0 items-center gap-2 font-mono text-sm font-semibold text-neutral-900">
					{model.name}
					<span className="rounded-full border border-primary-150 bg-primary-70 px-2 py-0.5 font-sans text-xs font-medium text-primary-710">
						v{model.version}
					</span>
				</a>
			</ShellSlot>

			<ShellSlot name={OSW_SLOTS.headerActions}>
				<ExternalLink
					href={SOURCE_URL}
					className="grid size-9 place-items-center rounded-lg text-neutral-660 transition-colors hover:bg-neutral-20 hover:text-neutral-900"
					aria-label="Source on GitHub"
					title="GitHub"
				>
					<Icon brand="github" size={18} />
				</ExternalLink>
			</ShellSlot>
		</>
	);
}

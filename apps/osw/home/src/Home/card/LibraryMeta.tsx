import { libraryKinds, type Library } from '../data';
import { formatCount, useNpmStats } from '../npm';

const pill = 'inline-flex items-center rounded-md px-1.5 py-0.5 font-mono text-xs';
const neutralPill = `${pill} bg-neutral-20 text-neutral-660`;
const versionPill = `${pill} bg-tertiary-70 text-tertiary-700`;
const downloadsPill = `${pill} bg-secondary-70 text-secondary-710`;

/** Version and weekly downloads for npm packages; a fixed label for the other kinds. */
export function LibraryMeta({ library }: { library: Library }) {
	const { badge } = libraryKinds[library.type];
	const stats = useNpmStats(badge ? undefined : library.name);

	if (badge) {
		return (
			<div className="flex gap-2">
				<span className={neutralPill}>{badge}</span>
			</div>
		);
	}

	if (!stats) {
		return (
			<div className="flex gap-2" aria-hidden="true">
				<span className={`${neutralPill} w-14 motion-safe:animate-pulse`}>&nbsp;</span>
				<span className={`${neutralPill} w-16 motion-safe:animate-pulse`}>&nbsp;</span>
			</div>
		);
	}

	return (
		<div className="flex gap-2">
			{stats.version && <span className={versionPill}>v{stats.version}</span>}
			{stats.weeklyDownloads !== undefined && (
				<span className={downloadsPill} title={`${stats.weeklyDownloads.toLocaleString('en')} downloads last week`}>
					{formatCount(stats.weeklyDownloads)}/wk
				</span>
			)}
		</div>
	);
}

// What `status` reports, from what it found: sections of lines, some of which are failures.

const line = (mark, text, failed = false) => ({ text: `  ${mark.padEnd(6)} ${text}`, failed });
const ok = (text) => line('[ok]', text);
const warn = (text) => line('[warn]', text);
const bad = (text) => line('[FAIL]', text, true);
const plain = (text) => ({ text: `  ${text}`, failed: false });

/** Names in a column */
const labels = (names) => {
	const width = Math.max(0, ...names.map((name) => name.length));
	return (name) => name.padEnd(width);
};

export function addressLines({ apps, services }, addresses) {
	const items = [...Object.values(apps), ...Object.values(services)];
	const rows = [
		// What nothing requests may not speak HTTP, so it gets no http://
		...addresses.map(({ name, target, url, check }) => [name, check ? url.origin : url.host, ...[target].filter((other) => other !== name)]),
		...items.flatMap(({ name, ports: [, ...others] }) => others.map(({ host }) => [name, `localhost:${host}`])),
		...items.flatMap(({ name, debugPorts = [] }) => debugPorts.map(({ host }) => [name, `localhost:${host}`, 'debugger'])),
	];
	const label = labels(rows.map(([name]) => name));
	return rows.map(([name, address, note]) => plain(`${label(name)} ${address}${note ? ` (${note})` : ''}`));
}

/** An app that does not run is only wrong when it was asked for */
export function appLines(apps, wanted) {
	const label = labels(apps.map(({ name }) => name));
	return apps.map(({ name, container }) => container ? ok(`${label(name)} ${container.status}`) : (wanted.includes(name) ? bad : warn)(`${label(name)} not running. "run ${name}" starts it.`));
}

/**
 * A container of the infrastructure. One that ended without an error did its job, unless the config names it as a service that
 * apps use.
 */
function serviceLine(text, { state, status }, isNeeded) {
	const done = !isNeeded && state === 'exited' && status.startsWith('Exited (0)');
	const mark = done ? ok : state !== 'running' || status.includes('(unhealthy)') ? bad : status.includes('(health: starting)') ? warn : ok;
	return mark(`${text} ${status}`);
}

/** @param {string[]} needed the services of the config, @param containers those of the infrastructure without the tunnel's */
export function serviceLines(needed, containers) {
	const missing = needed.filter((name) => !containers.some(({ service }) => service === name));
	const label = labels([...needed, ...containers.map(({ service }) => service)]);
	return [
		...containers.toSorted((a, b) => a.service.localeCompare(b.service)).map((container) => serviceLine(label(container.service), container, needed.includes(container.service))),
		...missing.map((name) => bad(`${label(name)} not created. "infra" starts it.`)),
	];
}

const hints = ({ server, zone, identity }) => [
	'Hints:',
	`- "not granted": the name is outside *.<FRP_GATE_USER>.${zone}; check FRP_GATE_USER in ${identity}.`,
	`- "unknown client or invalid token", login refused: FRP_GATE_TOKEN is wrong or the client is disabled; ask the admin of ${server}.`,
	'- "already exists": another machine runs with the same DEV_DEVICE, or another project uses the same name.',
	`- After a change of ${identity}: "env", "infra" and "tunnel", then start the apps again.`,
].map(plain);

/**
 * @param tunnel of the config
 * @param {string[]} proxies the names that should be public; none without a dev.env
 * @param container frpc's, if there is one
 * @param log of it, as frpc-log.mjs reads it
 */
export function tunnelLines(tunnel, proxies, container, log) {
	if (!proxies.length) {
		return [plain(`nothing is public: that takes a ${tunnel.identity} and a "subdomain"`)];
	}
	if (!container?.running) {
		return [bad('not running. "tunnel" starts it.')];
	}
	const lines = [
		log.loggedIn ? ok(`logged in to ${tunnel.server}`) : bad(`not logged in to ${tunnel.server}`),
		...log.proxies.map(({ name, state }) => state === 'public' ? ok(`${name} is public`)
			: bad(`${name} is not public${log.loggedIn && state === 'unknown' ? ': the tunnel does not know it. "tunnel" starts it with the names of now.' : ''}`)),
	];
	return [
		...lines,
		...(log.problems.length ? [plain('Its last errors and warnings:'), ...log.problems.map((problem) => plain(`  ${problem}`))] : []),
		...(lines.some(({ failed }) => failed) ? hints(tunnel) : []),
	];
}

const GATEWAY = new Set([502, 503, 504]);

/** @param answer the HTTP status, or the `error` instead of one. A path that the config names must succeed; a first page may refuse. */
function requestLine(text, { checked, proxy }, { status, error }) {
	const fails = error || status >= (checked ? 400 : 500);
	const why = /SSL|TLS|CERT/i.test(error ?? '') ? ' (the gateway has no certificate for a name that is not public: see the tunnel)'
		: proxy && GATEWAY.has(status) ? ' (the gateway answers, the app does not)' : '';
	return (fails ? bad : ok)(`${text} -> ${error ?? status}${why}`);
}

/** @param results `{ address, answer }`, @param idle the names of what does not run and was not asked */
export function requestLines(results, idle) {
	const label = labels(results.map(({ address }) => address.name));
	return [
		...results.map(({ address, answer }) => requestLine(`${label(address.name)} ${address.url.origin}${address.check}`, address, answer)),
		...(idle.length ? [plain(`not asked, as it does not run: ${idle.join(', ')}`)] : []),
	];
}

export const report = (sections) => ({
	text: sections.map(([title, lines]) => [title, ...lines.map(({ text }) => text)].join('\n')).join('\n\n'),
	failed: sections.some(([, lines]) => lines.some(({ failed }) => failed)),
});

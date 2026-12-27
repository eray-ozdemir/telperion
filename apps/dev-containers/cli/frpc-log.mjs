// What frpc's log says about the tunnel: its last login attempt, and which names it made public since.

/** A login attempt. The image's own first line stands in when frpc ended before one: its banner and config are no problems. */
const ATTEMPT = /try to (re)?connect to server|start frpc service|^Starting FRP client/i;
const PROBLEM = /\[[EW]\]|error|refused|not granted|already exists|failed/i;
const MAX_PROBLEMS = 10;

/** frpc writes a proxy's name with or without the user before it, by its version: `[alice.shop-web-pc]`, `[shop-web-pc]` */
const names = (line, proxy) => line.includes(`[${proxy}]`) || line.includes(`.${proxy}]`);

/**
 * @param text the log, without colours
 * @param {string[]} proxies the names that should be public
 * @returns {{ loggedIn: boolean, proxies: { name: string, state: 'public' | 'failed' | 'unknown' }[], problems: string[] }}
 * `unknown`: frpc never named it, so its configuration is older than the name
 */
export function readFrpcLog(text, proxies) {
	const lines = text.split(/\r?\n/).filter((line) => line.trim());
	const recent = lines.slice(Math.max(0, lines.findLastIndex((line) => ATTEMPT.test(line))));
	const stateOf = (proxy) => recent.some((line) => names(line, proxy) && /start proxy success/i.test(line)) ? 'public'
		: lines.some((line) => names(line, proxy)) ? 'failed' : 'unknown';
	return {
		loggedIn: recent.some((line) => /login to server success/i.test(line)),
		proxies: proxies.map((name) => ({ name, state: stateOf(name) })),
		problems: recent.filter((line) => PROBLEM.test(line)).map((line) => line.trim()).slice(-MAX_PROBLEMS),
	};
}

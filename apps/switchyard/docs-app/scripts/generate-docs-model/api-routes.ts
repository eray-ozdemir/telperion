import type { ApiRoute, Field, Listener } from '../../src/model/types';
import { bracedAt, docMarkdown, funcBody, funcDoc, readPackage, type GoPackage } from '../../../../../apps/osw/kit/build/src/docs-model/go-source';
import { fieldsOf, structFields } from './go-fields';

const STATUS: Record<string, number> = {
	OK: 200,
	NoContent: 204,
	BadRequest: 400,
	Unauthorized: 401,
	NotFound: 404,
	TooManyRequests: 429,
	InternalServerError: 500,
	ServiceUnavailable: 503,
};

/** One `mux.Handle…("GET /path", handler)` */
interface Registration {
	method: ApiRoute['method'];
	path: string;
	/** Method of the options that handles it; `undefined` for an inline function or another package's handler */
	handler?: string;
	/** The registration up to the next one: the body of an inline handler */
	source: string;
	/** Inside an `if o.Jobs != nil { … }` */
	needsGitHub: boolean;
}

function registrations(body: string): Registration[] {
	return body.split(/^(?=\t+(?:mux|api)\.Handle)/m).flatMap((source) => {
		const [, indent, method, path, rest] = /^(\t+)\w+\.Handle(?:Func)?\("(GET|POST) (\/[^"]*)", (.*)/.exec(source) ?? [];
		const handler = /^(?:.*HandlerFunc\()?o\.(\w+)\)/.exec(rest ?? '')?.[1];

		return path ? [{ method: method as ApiRoute['method'], path, handler, source, needsGitHub: indent.length > 1 }] : [];
	});
}

/** Reads the handlers of `internal/api` and the structs of the packages they decode */
export class ApiReader {
	readonly #api: GoPackage;

	/** @param texts descriptions of routes whose handler has no doc comment, by `METHOD /path` */
	constructor(
		private readonly libRoot: string,
		private readonly texts: Record<string, string>,
		private readonly problems: string[],
	) {
		this.#api = readPackage(libRoot, 'internal/api');
	}

	/** The routes a constructor such as `NewAgents` registers */
	listener(constructorName: string, about: Omit<Listener, 'routes'>): Listener {
		const routes = registrations(funcBody(this.#api, constructorName) ?? '').map((registration) => this.#route(registration));

		if (!routes.length) this.problems.push(`internal/api: ${constructorName} registers no routes`);

		return { ...about, routes };
	}

	#route({ method, path, handler, source, needsGitHub }: Registration): ApiRoute {
		const body = (handler && funcBody(this.#api, handler)) ?? source;

		return {
			method,
			path,
			description: this.#description(`${method} ${path}`, handler),
			query: [...new Set([...body.matchAll(/(?:\bq|Query\(\))\.Get\("(\w+)"\)/g)].map(([, name]) => name))],
			body: this.#body(body),
			statuses: this.#statuses(body),
			needsGitHub,
		};
	}

	#description(route: string, handler?: string): string {
		const doc = handler ? docMarkdown(funcDoc(this.#api, handler) ?? [], { name: handler }) : '';
		// `GET /api/use?days=1|7|30: how well …`, `… (go-kit session)`, and `one machines.Report` → `one report`
		const text = doc.replace(/^GET \S+: /, '').replace(/ \(go-kit \w+\)/g, '').replace(/\b[a-z]+\.([A-Z]\w+)\b/g, (_, type: string) => type.toLowerCase());
		const description = this.texts[route] ?? text;

		if (!description) this.problems.push(`internal/api: ${route} has no doc comment and no description in the generator`);

		return description.charAt(0).toUpperCase() + description.slice(1);
	}

	/** Fields of what the handler decodes: `var d decisions.Decision`, or a struct written in place */
	#body(body: string): Field[] {
		const variable = /\.Decode\(&(\w+)\)/.exec(body)?.[1];
		const declaration = new RegExp(`var ${variable} (?:(\\w+)\\.(\\w+)$|struct \\{)`, 'm').exec(body);

		if (!variable || !declaration) return [];

		const [, pkg, type] = declaration;

		return pkg
			? structFields(readPackage(this.libRoot, `internal/${pkg}`), type, this.problems)
			: fieldsOf(this.#api, bracedAt(body, declaration.index) ?? '', this.problems);
	}

	#statuses(body: string): number[] {
		const failed = /\bo\.failed\(/.test(body) ? ['InternalServerError'] : [];
		const names = new Set([...[...body.matchAll(/\bhttp\.Status(\w+)/g)].map(([, name]) => name), ...failed]);
		const codes = [...names].map((name) => STATUS[name]);

		if (codes.includes(undefined as never)) this.problems.push(`internal/api: unknown status among ${[...names].join(', ')}`);

		// A handler that sets none answers 200
		return (codes.some((code) => code < 300) ? codes : [200, ...codes]).sort((a, b) => a - b);
	}
}

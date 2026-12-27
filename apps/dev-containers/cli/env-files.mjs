// The .env files, written from committed templates (`envTemplates`): README.md, "The .env files". Values are never printed.

import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseEnv } from 'node:util';

import { fillIn } from './addresses.mjs';
import { localFiles } from './checkout.mjs';
import { DevError } from './errors.mjs';

const KEY_LINE = /^(\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*)(.*)$/;
/** `<...>`, and the comment after it */
const BLANK = /^<(.*)>(\s+#.*)?$/;
const SHARED_NAME = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/;
/** Shorter values were typed by someone, or cut */
const MIN_SECRET_LENGTH = 32;

const isSecret = (value) => (value ?? '').length >= MIN_SECRET_LENGTH;
const newSecret = () => randomBytes(32).toString('base64url');
const isBlank = (value) => BLANK.test(value ?? '');
/** What a person filled in; the text of a template that someone copied by hand is none */
const filledIn = (value) => isBlank(value) ? '' : value ?? '';

/** A value as parseEnv reads it back; it knows no escapes, only three kinds of quotes */
const written = (value) => /^[^\s#'"`]*$/.test(value) ? value : ['"', "'", '`'].filter((quote) => !value.includes(quote)).map((quote) => `${quote}${value}${quote}`)[0] ?? value;

/**
 * The kinds of blanks, by their first word; `value` gets what is after it, the current value, the main checkout's and the shared
 * secrets. What a person filled in is good for every checkout; a secret belongs to a database, which each checkout has its own of.
 */
const BLANKS = {
	generated: { value: ({ current }) => isSecret(current) ? current : newSecret() },
	shared: { value: ({ rest, shared }) => shared.get(rest) },
	optional: { value: ({ current, inMain }) => filledIn(current ?? inMain) },
	required: { value: ({ current, inMain }) => filledIn(current ?? inMain), needed: true },
};

/** A template's lines: `{ line }`, with `key` and `before` (up to the value) of a setting, and `blank`, `rest` and `comment` of a `<...>` */
export const parseTemplate = (text) => text.split(/\r?\n/).map((line) => {
	const [, before, key, value] = KEY_LINE.exec(line) ?? [];
	const [, content, comment = ''] = BLANK.exec(value?.trim() ?? '') ?? [];
	if (content === undefined) {
		return { line, key };
	}
	const [, kind, rest] = /^(generated|shared|optional)\b[\s:]*(.*)$/.exec(content) ?? [undefined, 'required', content];
	if (kind === 'shared' && !SHARED_NAME.test(rest)) {
		throw new DevError(`${key}: <shared ...> needs a name, like <shared oidc-client-secret>`);
	}
	return { line, key, before, blank: BLANKS[kind], shared: kind === 'shared', rest, comment };
});

/**
 * One value per name of `<shared name>`: the first that a current .env has, or a new one
 * @param files {{ lines: object[], current: Record<string, string> }[]}
 */
export function sharedSecrets(files) {
	const holders = files.flatMap(({ lines, current }) => lines.filter(({ shared }) => shared).map(({ key, rest }) => ({ name: rest, value: current[key] })));
	return new Map([...new Set(holders.map(({ name }) => name))]
		.map((name) => [name, holders.filter((holder) => holder.name === name).map(({ value }) => value).find(isSecret) ?? newSecret()]));
}

/** @returns {{ text: string, unset: string[], kept: string[] }} the file; the keys to fill in; those the template does not have */
export function renderEnv({ lines, current, main = {} }, { shared, placeholders }) {
	const settings = lines.map((item) => item.blank ? { ...item, value: item.blank.value({ ...item, shared, current: current[item.key], inMain: main[item.key] }) } : item);
	const keys = new Set(lines.map(({ key }) => key));
	const kept = Object.keys(current).filter((key) => !keys.has(key));
	const text = settings.map(({ line, key, before, blank, value, comment }) => blank ? `${before}${written(value)}${comment}` : key ? fillIn(line, placeholders) : line).join('\n').trimEnd();
	const additions = kept.length ? ['', '# Not in the template, kept', ...kept.map((key) => `${key}=${written(current[key])}`)] : [];
	return { text: [text, ...additions, ''].join('\n'), unset: settings.filter(({ blank, value }) => blank?.needed && !value).map(({ key }) => key), kept };
}

/** `apps/api/.env.example` → `apps/api/.env` */
export const envFileOf = (template) => template.replace(/\.[^.]+$/, '');

export function readTemplate(root, template) {
	try {
		return parseTemplate(readFileSync(join(root, template), 'utf8'));
	} catch (error) {
		throw error instanceof DevError ? new DevError(`${template}: ${error.message}`) : error;
	}
}

/** The values of the last of these files; none without a file */
const valuesOf = (files) => files.slice(-1).reduce((_, file) => parseEnv(readFileSync(file, 'utf8')), {});

/** Writes the file of every template; all are rendered first, so an error leaves the old ones */
export function writeEnvFiles(root, templates, placeholders) {
	const files = templates.map((template) => {
		const path = envFileOf(template);
		const own = join(root, path);
		return { path, lines: readTemplate(root, template), current: valuesOf([own].filter((file) => existsSync(file))), main: valuesOf(localFiles(root, path)) };
	});
	const shared = sharedSecrets(files);
	const rendered = files.map((file) => ({ path: file.path, ...renderEnv(file, { shared, placeholders }) }));
	rendered.forEach(({ path, text }) => writeFileSync(join(root, path), text));
	return rendered;
}

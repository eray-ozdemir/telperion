import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { Inline } from './Inline';
import { plainText } from './plain-text';

// The real ones render custom elements of @telperion/elements, which need a browser
vi.mock('@osw/react', () => ({
	Code: ({ code }: { code: string }) => <code>{code}</code>,
	ExternalLink: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a>,
}));

/** The markup without classes */
const html = (text: string) => renderToStaticMarkup(<Inline text={text} />).replace(/ class="[^"]*"/g, '');
const CASES = [
	['bold text', '**bold** and __bold__', '<strong>bold</strong> and <strong>bold</strong>', 'bold and bold'],
	['code in bold', '**`env` while nothing runs** picks', '<strong><code>env</code> while nothing runs</strong> picks', 'env while nothing runs picks'],
	['bold that is only code', '**`strategy`**: x', '<strong><code>strategy</code></strong>: x', 'strategy: x'],
	['code with the bold marker in it', '**`a * b`** __`API_KEY`__', '<strong><code>a * b</code></strong> <strong><code>API_KEY</code></strong>', 'a * b API_KEY'],
	['a link in bold', '**[docs](/x)**', '<strong><a href="/x">docs</a></strong>', 'docs'],
	['markers in code', '`**not bold**`', '<code>**not bold**</code>', '**not bold**'],
	['code in a link', '[`name`](/x)', '<a href="/x"><code>name</code></a>', 'name'],
];

describe('inline markdown', () => {
	it.each(CASES)('renders %s', (_, markdown, expected) => expect(html(markdown)).toBe(expected));
	it.each(CASES)('reads %s as plain text', (_, markdown, _html, expected) => expect(plainText(markdown)).toBe(expected));
});

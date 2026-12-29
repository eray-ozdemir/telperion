import { Features } from './Features';
import { Gallery } from './Gallery';
import { Guides } from './Guides';
import { Hero } from './Hero';
import { Install } from './Install';

export function HomePage() {
	return (
		<main>
			<Hero />
			<Gallery />
			<Install />
			<Features />
			<Guides />
		</main>
	);
}

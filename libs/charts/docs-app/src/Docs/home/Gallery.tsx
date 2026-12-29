import { HomeSection } from '@osw/docs';
import { model } from '../model';
import { GalleryTile } from './GalleryTile';

export function Gallery() {
	return (
		<HomeSection id="gallery" title="Charts" intro="Open one for examples you can edit, a playground and its API.">
			<div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
				{model.charts.map((chart) => (
					<GalleryTile key={chart.id} chart={chart} />
				))}
			</div>
		</HomeSection>
	);
}

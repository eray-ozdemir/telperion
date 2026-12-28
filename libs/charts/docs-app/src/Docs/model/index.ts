import generated from '../../generated/charts-model.json';
import type { ChartDoc, ChartsModel, PageDoc } from './types';

export type { ApiEntry, ChartDoc, ChartsModel, ElementDoc, PageDoc, Segment } from './types';

export const model = generated as ChartsModel;

export const getChart = (id: string): ChartDoc | undefined => model.charts.find((chart) => chart.id === id);
export const getGuide = (id: string): PageDoc | undefined => model.guides.find((guide) => guide.id === id);

/** The page's first live example: what its gallery tile and the home page show */
export const firstExample = ({ segments }: PageDoc): string => segments.flatMap((segment) => (segment.type === 'example' ? [segment.html] : []))[0] ?? '';

export const INSTALL_COMMAND = `pnpm add ${model.packageName}`;

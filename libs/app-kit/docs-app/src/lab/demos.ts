import type { ComponentType } from 'react';
import type { DemoName } from '../demos';
import { StrategyDemo } from './action/StrategyDemo';
import { RenewalDemo } from './session/RenewalDemo';

/** What a lab frame renders for each demo */
export const DEMOS: Record<DemoName, ComponentType> = {
	strategies: StrategyDemo,
	renewal: RenewalDemo,
};

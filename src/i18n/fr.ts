import { FR_EVO } from './fr-evo';
import { FR_DATA } from './fr-data';
import { FR_UI } from './fr-ui';

/** The French dictionary: English source string → French. */
export const FR: Record<string, string> = { ...FR_DATA, ...FR_EVO, ...FR_UI };

import { docsRemote } from '@osw/docs';
import '../styles/docs.css';
import Docs from './Docs';

/** Module Federation entry (`osw/charts/Docs`): mounts the docs into the shell's `<osw-charts>` */
export const bootstrap = docsRemote(Docs);

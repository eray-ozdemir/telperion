import { docsRemote } from '@osw/docs';
import '../styles/docs.css';
import Docs from './Docs';

/** Module Federation entry (`osw/analytics/Docs`): mounts the docs into the shell's `<osw-analytics>` */
export const bootstrap = docsRemote(Docs);

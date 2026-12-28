import { docsRemote } from '@osw/docs';
import '../styles/docs.css';
import Docs from './Docs';

/** Module Federation entry (`osw/palette/Docs`): mounts the docs into the shell's `<osw-palette>` */
export const bootstrap = docsRemote(Docs);

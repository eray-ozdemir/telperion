import { docsRemote } from '@osw/docs';
import '../styles/docs.css';
import Docs from './Docs';

/** Module Federation entry (`osw/mfe/Docs`): mounts the docs into the shell's `<osw-mfe>` */
export const bootstrap = docsRemote(Docs);

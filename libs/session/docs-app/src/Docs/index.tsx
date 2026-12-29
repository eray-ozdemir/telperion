import { docsRemote } from '@osw/docs';
import '../styles/docs.css';
import Docs from './Docs';

/** Module Federation entry (`osw/session/Docs`): mounts the docs into the shell's `<osw-session>` */
export const bootstrap = docsRemote(Docs);

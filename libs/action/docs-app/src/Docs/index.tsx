import { docsRemote } from '@osw/docs';
import '../styles/docs.css';
import Docs from './Docs';

/** Module Federation entry (`osw/action/Docs`): mounts the docs into the shell's `<osw-action>` */
export const bootstrap = docsRemote(Docs);

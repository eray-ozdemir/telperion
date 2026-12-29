import { docsRemote } from '@osw/docs';
import '../styles/docs.css';
import Docs from './Docs';

/** Module Federation entry (`osw/auto-proxy/Docs`): mounts the docs into the shell's `<osw-auto-proxy>` */
export const bootstrap = docsRemote(Docs);

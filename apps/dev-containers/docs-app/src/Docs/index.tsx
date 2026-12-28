import { docsRemote } from '@osw/docs';
import '../styles/docs.css';
import Docs from './Docs';

/** Module Federation entry (`osw/dev-containers/Docs`): mounts the docs into the shell's `<osw-dev-containers>` */
export const bootstrap = docsRemote(Docs);

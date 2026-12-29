import { docsRemote } from '@osw/docs';
import '../styles/docs.css';
import Docs from './Docs';

/** Module Federation entry (`osw/runner-route/Docs`): mounts the docs into the shell's `<osw-runner-route>` */
export const bootstrap = docsRemote(Docs);

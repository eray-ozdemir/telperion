import { docsRemote } from '@osw/docs';
import '../styles/docs.css';
import Docs from './Docs';

/** Module Federation entry (`osw/docker-frp/Docs`): mounts the docs into the shell's `<osw-docker-frp>` */
export const bootstrap = docsRemote(Docs);

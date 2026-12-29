import { docsRemote } from '@osw/docs';
import '../styles/docs.css';
import Docs from './Docs';

/** Module Federation entry (`osw/lit-kit/Docs`): mounts the docs into the shell's `<osw-lit-kit>` */
export const bootstrap = docsRemote(Docs);

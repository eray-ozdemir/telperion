import { minutes } from '@telperion/js-utils/time';
import { HmacSeal, type HmacSealKey, randomToken } from '@telperion/node-utils/crypto';

/**
 * What the app keeps of a session's refresh tokens, in the session's row: no token and nothing one can be made of
 * without the key
 */
export interface RefreshState {
  /** Counts the tokens of the session that were used */
  readonly generation: number;
  /** Tells the current token from others of its generation */
  readonly nonce: string;
  /** The nonce of the token before it, `null` for the first one */
  readonly previousNonce: string | null;
  /** When the current token was made, in milliseconds since the epoch */
  readonly rotatedAt: number;
}

/** A refresh token for the client, and the state to save with it */
export interface IssuedRefreshToken {
  readonly token: string;
  readonly state: RefreshState;
}

/**
 * What to do with a presented refresh token
 *
 * - `renewed`: save `state`, send `token` and a new access token
 * - `refused`: a late request whose successor is in use already. Answer 401, but keep the session and **do not clear
 *   the cookie**: it holds the newer token by now
 * - `ended`: a token came back that was replaced long ago, so two parties have it. End the session, answer 401 and
 *   clear the cookie
 */
export type RefreshVerdict =
  | ({ readonly verdict: 'renewed' } & IssuedRefreshToken)
  | { readonly verdict: 'refused' }
  | { readonly verdict: 'ended' };

/** Options of {@link RefreshRotation} */
export interface RefreshRotationOptions {
  /**
   * A secret of at least 32 bytes that signs the tokens, or several: the first one signs, all of them are accepted.
   * Derive it with `deriveKey` of `@telperion/node-utils/crypto`.
   */
  key: HmacSealKey | readonly HmacSealKey[];

  /**
   * How long an old token may come back without harm, in milliseconds: two requests at once, an answer that got lost
   *
   * @default 1 minute
   */
  overlap?: number;
}

/** What a token carries, signed: nobody can make one for a session they only know the id of */
interface Claims {
  readonly session: string;
  readonly generation: number;
  readonly nonce: string;
}

/**
 * The rule of refresh tokens that work once: each use gives a new one, and an old one that comes back ends the session,
 * unless a lost answer or two requests at once explain it.
 *
 * | An old token comes back | within `overlap` | later |
 * | --- | --- | --- |
 * | and its successor was never used | the same successor again | another successor; the unused one stops working |
 * | and its successor was used | `refused`, the session goes on | `ended` |
 *
 * It has no database, cookie or lifetime. The app reads the session's row, hands it over and saves the answer, in one
 * transaction that locks the row (`SELECT … FOR UPDATE`): two requests at once must not both see the old state. An
 * error of the database is a 5xx, never a 401, or it signs people out.
 *
 * ```ts
 * const rotation = new RefreshRotation({ key: deriveKey(config.secret, 'my-app refresh-token') });
 *
 * const { token, state } = rotation.issue(sessionId); // at the sign-in
 *
 * const id = rotation.sessionOf(presented); // null: not a token of ours, answer 401
 * const answer = rotation.rotate(id, row.refresh, presented);
 * ```
 */
export class RefreshRotation {
  readonly #seal: HmacSeal;
  readonly #overlap: number;

  constructor({ key, overlap = minutes(1) }: RefreshRotationOptions) {
    this.#seal = new HmacSeal(key);
    this.#overlap = overlap;
  }

  /** The first token of a session */
  issue(session: string): IssuedRefreshToken {
    return this.#issued(session, { generation: 1, nonce: randomToken(16), previousNonce: null, rotatedAt: Date.now() });
  }

  /** The session a presented token belongs to, `null` when this app did not make it */
  sessionOf(token: string | null | undefined): string | null {
    return this.#seal.open<Claims>(token)?.session ?? null;
  }

  /**
   * What to do with a token
   *
   * @param session The id of the session whose `state` it is
   * @param state What was saved with the last token
   * @param token The presented one
   */
  rotate(session: string, state: RefreshState, token: string): RefreshVerdict {
    const claims = this.#seal.open<Claims>(token);
    const recent = Date.now() - state.rotatedAt <= this.#overlap;
    const presented = (generation: number, nonce: string | null) => claims?.generation === generation && claims.nonce === nonce;
    const renewed = (next: RefreshState): RefreshVerdict => ({ verdict: 'renewed', ...this.#issued(session, next) });

    if (claims?.session !== session) return { verdict: 'refused' };

    if (presented(state.generation, state.nonce)) {
      return renewed({ generation: state.generation + 1, nonce: randomToken(16), previousNonce: state.nonce, rotatedAt: Date.now() });
    }

    if (presented(state.generation - 1, state.previousNonce)) {
      return renewed(recent ? state : { ...state, nonce: randomToken(16), rotatedAt: Date.now() });
    }

    return { verdict: recent ? 'refused' : 'ended' };
  }

  #issued(session: string, state: RefreshState): IssuedRefreshToken {
    const { generation, nonce } = state;

    return { token: this.#seal.seal({ session, generation, nonce } satisfies Claims), state };
  }
}

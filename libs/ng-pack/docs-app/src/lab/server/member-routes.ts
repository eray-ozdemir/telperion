import { ApiReplies, type ApiRoutes } from '@osw/lab/server';
import type { Member } from './member';

/** The dialog demo's members. It keeps none, the page does: it names new ones, and refuses to remove the owner */
export class MemberRoutes {
	static readonly routes: ApiRoutes = {
		'POST members': async (request) => {
			const { name } = (await request.json()) as Pick<Member, 'name'>;
			const member: Member = { id: crypto.randomUUID(), name: name.trim(), role: 'Member' };

			return ApiReplies.json(201, member, `added ${member.name}`);
		},

		'DELETE members': async (_request, url) =>
			url.searchParams.get('role') === 'Owner'
				? ApiReplies.json(409, { code: 'LAST_OWNER', message: 'A team keeps at least one owner' }, 'last owner')
				: ApiReplies.json(200, { removed: url.searchParams.get('id') }, 'removed'),
	};
}

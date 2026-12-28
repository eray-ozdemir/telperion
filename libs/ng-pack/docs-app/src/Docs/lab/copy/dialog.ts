import type { DemoCopy } from '../demo-copy';

export const DIALOG_COPY: DemoCopy = {
	title: 'A dialog that waits for its action',
	code: `readonly remove = actionSignal({
  request: ({ id, role }: Member, { http }) => http.delete('api/members', { params: { id, role } }),
});
readonly removing = dialogSignal<Member>(this.remove);

readonly add = actionSignal({ request: (body: { name: string }, { http }) => http.post<Member>('api/members', body) });
readonly adding = dialogSignal(this.add);

readonly members = foldActions(initialMembers, [
  onSuccess(this.remove, (members, _, removed) => members.filter(({ id }) => id !== removed.id)),
  onSuccess(this.add, (members, added) => [...members, added]),
]);`,
};

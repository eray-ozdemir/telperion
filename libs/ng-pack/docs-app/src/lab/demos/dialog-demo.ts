import { ChangeDetectionStrategy, Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { actionSignal, foldActions, onSuccess } from '@telperion/ng-pack/action-signal';
import { DialogDirective, dialogSignal } from '@telperion/ng-pack/dialog';
import { ValidSubmitDirective } from '@telperion/ng-pack/forms';
import type { Member } from '../server/member';

/**
 * Two dialogs over one list: one asks about a member and stays open when the server refuses, the
 * other is about nothing in particular and holds a form that is new with every opening.
 */
@Component({
	selector: 'lab-dialog-demo',
	imports: [FormsModule, DialogDirective, ValidSubmitDirective],
	template: `
		<div class="lab-form lab-dialog-page">
			<section class="lab-card">
				<h3>Members</h3>
				<ul class="lab-list">
					@for (member of members(); track member.id) {
						<li class="lab-row lab-spread">
							<span>{{ member.name }} <span class="lab-muted">{{ member.role }}</span></span>
							<button type="button" class="lab-button lab-button-quiet" [attr.aria-label]="'Remove ' + member.name" (click)="removing.open(member)">Remove</button>
						</li>
					}
				</ul>
				<div class="lab-row">
					<button type="button" class="lab-button" (click)="adding.open()">Add a member</button>
				</div>
			</section>
		</div>

		<dialog class="lab-dialog" [tngDialog]="removing" aria-label="Remove a member">
			@if (removing.shown(); as member) {
				<div class="lab-form">
					<p>Remove <strong>{{ member.name }}</strong> from the team?</p>
					@if (remove.message(); as message) {
						<p class="lab-error" role="alert">{{ message }}</p>
					}
					<div class="lab-row">
						<button type="button" class="lab-button lab-button-quiet" (click)="removing.close()">Keep</button>
						<button type="button" class="lab-button" [disabled]="remove.pending()" (click)="remove.run(member)">{{ remove.pending() ? 'Removing…' : 'Remove' }}</button>
					</div>
				</div>
			}
		</dialog>

		<dialog class="lab-dialog" [tngDialog]="adding" aria-label="Add a member">
			@if (adding.shown() !== null) {
				<form class="lab-form" (tngValidSubmit)="add.run($event)">
					<label class="lab-label">
						Name
						<input name="name" ngModel required autofocus class="lab-input" />
					</label>
					@if (add.message(); as message) {
						<p class="lab-error" role="alert">{{ message }}</p>
					}
					<div class="lab-row">
						<button type="button" class="lab-button lab-button-quiet" (click)="adding.close()">Cancel</button>
						<button type="submit" class="lab-button" [disabled]="add.pending()">{{ add.pending() ? 'Adding…' : 'Add' }}</button>
					</div>
				</form>
			}
		</dialog>
	`,
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DialogDemo {
	private static readonly initialMembers: readonly Member[] = [
		{ id: 'ada', name: 'Ada Lovelace', role: 'Owner' },
		{ id: 'grace', name: 'Grace Hopper', role: 'Member' },
		{ id: 'alan', name: 'Alan Turing', role: 'Member' },
	];

	protected readonly remove = actionSignal({
		request: ({ id, role }: Member, { http }) => http.delete('api/members', { params: { id, role } }),
	});
	protected readonly removing = dialogSignal<Member>(this.remove);

	protected readonly add = actionSignal({
		request: (body: Pick<Member, 'name'>, { http }) => http.post<Member>('api/members', body),
	});
	protected readonly adding = dialogSignal(this.add);

	protected readonly members = foldActions(DialogDemo.initialMembers, [
		onSuccess(this.remove, (members, _, removed) => members.filter(({ id }) => id !== removed.id)),
		onSuccess(this.add, (members, added) => [...members, added]),
	]);
}

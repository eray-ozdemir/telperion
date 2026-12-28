/** What the demo shell offers its remotes */
export interface ShellContext {
	readonly user: string;
	/** Adds a line to the shell's log */
	readonly log: (text: string) => void;
}

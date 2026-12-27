/** The JSON shapes of the admin API (internal/api, internal/machines). */
import { Page } from '@telperion/ng-pack/pagination';

export type Presence = 'online' | 'offline' | 'waiting';
export type Power = 'ac' | 'battery' | 'unknown';

export interface Machine {
  name: string;
  /** `waiting`: the server has just started and has not heard from it yet. */
  presence: Presence;
  /** When it came online; only while it is. */
  since?: string;
  /** Absent when it never reported. */
  lastReport?: string;
  /** Only while online. */
  power?: Power;
  busy: number;
  capacity: number;
  /** The agent's version. */
  version?: string;
  /** How busy the machine itself is, with everything on it; absent when it is offline or its agent does not say. */
  load?: MachineLoad;
  /** What it offers, or last offered while it is not online; absent when its agent does not say. */
  groups?: MachineGroup[];
}

export interface MachineLoad {
  /** Busy percent of all processors over the last minute. */
  cpu: number;
  /** In bytes; caches do not count as used. */
  memory: { used: number; total: number };
}

/** Runners with one image and one label. */
export interface MachineGroup {
  name: string;
  /** What jobs ask for, together with `self-hosted`. */
  label: string;
  offers: string[];
  busy: number;
  /** Jobs at a time; absent when only the machine's slots limit it. */
  limit?: number;
  /** The organizations and repositories whose jobs it takes, and whether it could now. */
  serves: { scope: string; ready: boolean }[];
  /** The label is not the machine's own, so no job is sent to it. */
  refused?: boolean;
}

/** One message of GET /api/events: the whole state, sent at once and after every change. */
export interface Now {
  machines: Machine[];
  /** Absent when no GitHub account is configured. */
  jobs?: JobsNow;
}

export interface JobsNow {
  github: GitHubSource[];
  /** The longest first, without the jobs of `runner-route` itself. */
  running: Job[];
  /** The longest wait first. */
  queued: Job[];
  /** Grows with every job that ends. */
  finished: number;
}

/** How reading one GitHub account goes. */
export interface GitHubSource {
  owner: string;
  repos: number;
  /** When GitHub last answered; absent if it never did. */
  read?: string;
  /** Why nothing can be read at the moment. */
  problem?: string;
  /** Repos that cannot be read although others can. */
  failing: { repo: string; problem: string }[];
  /** While old runs are still read: the day that is at. */
  history?: string;
}

export interface Job {
  id: number;
  repo: string;
  workflow: string;
  name: string;
  branch: string;
  labels: string[];
  /** Absent before a runner took the job. */
  runner?: string;
  /** A machine's name, `hosted`, `unknown`, or `''` for a job that never got a runner. */
  place: string;
  /** Only when it is over. */
  conclusion?: string;
  created: string;
  started?: string;
  completed?: string;
  url: string;
  /** Why it waits, as far as the server knows; only while it is queued. */
  waits?: { text: string; lastReport?: string };
  /** What `runner-route` said when it sent the job there; only while it is queued. */
  routed?: { needs: string[]; reason: string };
}

/** GET /api/jobs. */
export type JobPage = Page<Job>;

/** GET /api/jobs/filters. */
export interface JobFilters {
  repos: string[];
  /** The machines, then `hosted` and `unknown`. */
  machines: string[];
}

/** GET /api/routing: a page of the decisions, and the numbers of all in the period. */
export interface RoutingPage extends Page<RoutingItem> {
  days: number;
  summary: RoutingRow;
  /** Only those that got a job with an estimate. */
  places: RoutingRow[];
}

/** How the estimates did, in all or for the jobs sent to one place. */
export interface RoutingRow {
  name: string;
  decisions: number;
  /** Decisions in which rules and estimates both chose, and those with the same choice. */
  compared: number;
  agreed: number;
  /** By how many seconds the others would be done earlier where the estimates choose, by their own numbers. */
  saved: number;
  /** Estimated jobs that succeeded. */
  measured: number;
  /** The median part by which the actual time was off the estimate; absent without one. */
  off?: number;
  within25: number;
  within50: number;
}

/** One decision of `runner-route`. */
export interface RoutingItem {
  at: string;
  repo: string;
  workflow: string;
  jobs: string[];
  url?: string;
  needs: string[];
  reason: string;
  /** Absent without estimates. */
  mode?: 'shadow' | 'on';
  chosen: RoutingChoice;
  /** What the rules or the estimates would have chosen instead; absent when they agree. */
  other?: RoutingChoice;
  source?: string;
  /** Why the estimates chose nothing. */
  unused?: string;
  /** Seconds from the jobs' creation to their end; absent until all have succeeded. */
  actual?: number;
  /** `''` while no job is there. */
  state: '' | 'open' | 'success' | 'failed';
}

/** A place a job can be sent to, and what was estimated for it, in seconds. */
export interface RoutingChoice {
  name: string;
  estimate?: number;
  wait?: number;
  normal?: number;
  slowdown?: number;
  basis?: string;
}

/** GET /api/use: how a period went. All durations are in seconds. */
export interface UseReport {
  from: string;
  to: string;
  /** How far back the history is kept, which can be less than the period. */
  keptFrom: string;
  total: UseRow;
  /** Every machine, then `hosted`, `unknown` and `''` (never got a runner) if they had jobs. */
  places: UseRow[];
  repos: UseRow[];
}

/** The numbers of one machine or repo, or of all. */
export interface UseRow {
  name: string;
  /** Only of machines that report. */
  time?: MachineTime;
  /** Absent when the server reads no jobs. */
  jobs?: JobNumbers;
}

export interface MachineTime {
  /** The start of the machine's history; absent when it never reported. */
  since?: string;
  /** While the server ran and knew the machine's state. */
  known: number;
  online: number;
  /** Slot-seconds: the busy ones, and all while it was online. */
  busy: number;
  slots: number;
}

export interface JobNumbers {
  finished: number;
  /** The durations of all added up. */
  seconds: number;
  /** Absent when no job got a runner, as the duration. */
  wait?: Spread;
  duration?: Spread;
  /** Of `judged`, the finished jobs that were not cancelled or skipped. */
  failed: number;
  judged: number;
}

export interface Spread {
  median: number;
  /** Where the slowest 5% begin. */
  slowest: number;
}

/** GET /api/version. */
export interface ServerInfo {
  version: string;
  /** The machines are made up. */
  demo: boolean;
  /** Whether it reads jobs from GitHub. */
  jobs: boolean;
}

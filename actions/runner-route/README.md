# runner-route

A composite GitHub Action that decides **where a later job runs**. The job says what it needs
(`linux`, `android`, `xcode`), each group of your self-hosted runners says what it offers, and the
action picks the best match: a group that has room, else a GitHub-hosted runner, else a group to
wait for. With [estimated finish times](#estimated-finish-times) it can pick the machine that would be done
first instead. The owner can be an organization or a personal account (see [Owners](#owners)).

The rules stay in one config file on the runner that runs this action, so changing one (order,
machines, what they offer, the quota) never touches the workflows that use it.

The action is bash with `curl` and `jq`. There is no Node and no build step.

## Usage

Two jobs: `route` runs on a small, always-up self-hosted runner and picks the runner;
`build` runs there.

```yaml
jobs:
  route:
    runs-on: [self-hosted, router]
    outputs:
      runner: ${{ steps.route.outputs.runner }}
    steps:
      - id: route
        uses: telperiontech/telperion/actions/runner-route@runner-route-v1.5.0
        with:
          profile: ci
          needs: linux android # leave it out for an ordinary Linux job

  build:
    needs: route
    runs-on: ${{ fromJSON(needs.route.outputs.runner) }}
    steps:
      - uses: actions/checkout@v4
      - run: echo "building on ${{ runner.name }}"
```

`fromJSON` turns the output into a label array (`["self-hosted", "build-box"]`) or a single
label (`"ubuntu-latest"`), which `runs-on` takes as it is.

The config path and the token usually come from the route runner's environment
(`RUNNER_ROUTE_CONFIG`, `RUNNER_ROUTE_TOKEN`, e.g. in the runner's `.env` file or its
container's environment), so the workflows only name a profile and what they need.

### Needs

- `needs` holds one or more names, separated by spaces, commas or line breaks. Without it a job
  needs `linux`.
- Names are plain (`a-z`, `0-9`, `.`, `_`, `-`) and match exactly. There is no version comparison: a
  group that should match both `xcode` and `xcode-27` offers both.
- `needs` is the whole list. `android` alone also matches a macOS machine that has the Android SDK;
  a job with Linux steps asks for `linux android`.
- A new platform is an image and a line where its group is declared. The action has no list of names.

## Inputs

| Input | Default | Description |
| --- | --- | --- |
| `profile` | `default` | Key in the config's `profiles`: the machines to consider, in order of preference. |
| `needs` | `linux` | What the job needs, see [above](#needs). |
| `job` | | Only for [estimates](#estimated-finish-times): the names of the later jobs this decision is for, one a line. Usually not needed. |
| `config` | env `RUNNER_ROUTE_CONFIG` | Path of the JSON config on the runner. |
| `token` | env `RUNNER_ROUTE_TOKEN` | Token that can list the owner's self-hosted runners and, with `fallback_quota`, read its billing usage. See [Owners](#owners) for the permissions. |
| `owner` | `github.repository_owner` | Organization or personal account whose runners are listed. |
| `org` | | Deprecated old name of `owner`, still read when `owner` is empty. |

The token is sent only to the GitHub API, in a header file rather than on curl's command
line. It is never logged, and in Actions it is masked.

## Outputs

| Output | Description |
| --- | --- |
| `runner` | JSON for `runs-on`: the chosen group's labels, or the label or labels of a GitHub-hosted runner. Read it with `fromJSON(...)`. |
| `target` | The chosen target's name, or that of the hosted runner (`fallback` when the config has no `hosted`). |
| `group` | The chosen group's name; empty for a hosted runner. |
| `decision` | `idle` (the group has room), `queue` (the job waits for the group) or `fallback` (a GitHub-hosted runner). |

The job log says what was chosen, and why each other group was not:

```
runner-route: your-org is an organization
runner-route: profile 'ci' tries: laptop, desktop; the job needs linux, android
  laptop: skipped, it does not offer android
  desktop/linux: skipped, it does not offer android
  desktop/android: chosen
runner-route: target=desktop group=android runner=["self-hosted","desktop-box-android"] decision=idle
```

The action fails only on a missing or invalid config, an unknown profile or owner, a missing or
rejected token, a malformed `needs`, and when **nothing offers** what the job needs. A target that
cannot be read (timeout, HTTP error, bad JSON) does not fail it. When the runner list cannot be
fetched for another reason than the token, it logs a warning and goes on without it.

## Config

```json
{
  "fallback": "ubuntu-latest",
  "when_busy": "queue",
  "fallback_quota": { "included_usd": 12, "reserve_usd": 1.2 },
  "hosted": {
    "linux": { "runs_on": "ubuntu-latest", "offers": ["linux", "amd64", "android"], "usd_per_minute": 0.006 },
    "macos": { "runs_on": "macos-26", "offers": ["macos", "arm64", "xcode", "xcode-26"], "usd_per_minute": 0.062 }
  },
  "report_url": "http://panel.example.com/decisions",
  "targets": {
    "laptop": {
      "labels": ["self-hosted", "laptop-box"],
      "status": {
        "url": "http://panel.example.com/status/laptop.json",
        "backup_urls": ["http://laptop.example.com/status.json"],
        "max_age": 60,
        "accept": ".power == \"ac\"",
        "free": ".capacity - .busy"
      }
    },
    "desktop": { "labels": ["self-hosted", "desktop-box"] }
  },
  "profiles": {
    "default": ["laptop", "desktop"],
    "image": ["desktop", "laptop"]
  }
}
```

| Field | Description |
| --- | --- |
| `fallback` | Required. The hosted runner when `hosted` is not configured: a label (`"ubuntu-latest"`) or a label array (`["ubuntu-24.04-arm"]`). It offers `linux`. |
| `targets.<name>.labels` | Required. The labels of the machine's runners, all of them. |
| `targets.<name>.groups` | Optional. What the machine offers, when no status says it: an array of `name`, `labels`, `offers` and optionally `limit` (jobs at a time). See [Where offers come from](#where-offers-come-from). |
| `targets.<name>.status` | Optional. An endpoint the route runner can reach that tells whether the machine should take jobs now. |
| `status.url` | `http://` or `https://` URL answering a JSON object with a numeric `time` field (unix seconds). No credentials are sent. |
| `status.backup_urls` | Optional. An array of further URLs serving the same status, asked in order while `status.url` gives no usable one. See [Backup addresses](#backup-addresses). |
| `status.max_age` | Seconds; an older `time` means the machine is off (asleep, offline). Default `120`. |
| `status.accept` | A jq expression on the status JSON; the machine should take jobs only when it is exactly `true`. Default `true` (any fresh status). |
| `status.free` | A jq expression on the status JSON giving the number of jobs the machine can start now. When set, or when the status has groups, the machine's room comes from its status instead of the runner list. Default, for a status with groups: `.capacity - .busy`. See [Autoscaled runners](#autoscaled-runners). |
| `status.capacity` | Optional, only with `free`. A jq expression giving how many jobs the machine runs at most, its weight when jobs queue. Default `.capacity`. |
| `profiles.<name>` | Target names in order of preference. With an empty list only hosted runners are considered. |
| `hosted.<name>` | Optional. A GitHub-hosted runner: `runs_on` (a label or an array), `offers`, `usd_per_minute`. Every profile may use every one of them. Without it, `fallback` is the only one. |
| `when_busy` | Optional. `"fallback"` (default) or `"queue"`: whether a busy machine is preferred to a hosted runner of unknown cost. See [The decision](#the-decision). |
| `fallback_quota` | Optional, only with `when_busy: "queue"`: `{"included_usd": <n>, "reserve_usd": <n>}`. See [The hosted quota](#the-hosted-quota). |
| `estimate` | Optional: `{"mode": "off" \| "shadow" \| "on", "url": "<url>"}`. See [Estimated finish times](#estimated-finish-times). |
| `sources` | Optional, only for `estimate`: limits and conditions for hosted runners. See [Sources](#sources). |
| `report_url` | Optional. Where the decision is posted, see [Reporting the decision](#reporting-the-decision). |

The config is checked before anything else; all problems of its shape are reported at once.
A profile naming an unknown target and an `accept`, `free` or `capacity` rule that is not
valid jq are errors too. v1.0.0 to v1.3.0 ignore `hosted`, `groups` and `report_url`, and v1.4.0 `estimate` and
`sources`, so one file serves old and new versions.

`hosted` is for GitHub's standard runners. Larger runners cost money for public repositories too,
which the quota rule does not know. GitHub's `ubuntu-24.04` image has the Android SDK, so it can offer
`android`; look up what the [images](https://github.com/actions/runner-images) hold before you declare more.

### Where offers come from

A target is a machine. It has one or more **groups**: runners with the same image and the same
labels. The action reads them from the first place that has them:

1. the target's status ([`groups` in the answer](#groups-in-a-status)), from any of its addresses and
   **however old** the answer is: `max_age` decides whether the machine is up, not what it offers;
2. `targets.<name>.groups` in the config, for a setup whose status has no groups;
3. else one group with the target's own `labels` that offers `linux`.

When two addresses disagree, each is believed for what it knows: with an old answer that has groups
and a fresh one that has only totals, the machine is up, its room comes from the fresh answer, and what it
offers from the old one. How busy a single group is, and whether its autoscaler is ready, is then not
known and does not count, for or against it.

A group's room is `min(group limit − group busy, the machine's free rule)`; a part that is not known
does not limit. Without a `free` rule or groups in the status it is the number of idle runners with
the group's labels, from the runner list (labels match case-insensitively, as at GitHub).

- **Groups must not share a label** besides `self-hosted`. GitHub gives a job to any runner that has
  all of the job's labels, so a plain job could land on an Android runner that also has the plain label.
- A machine with **no** Linux group (macOS only) needs its `groups` in the config as well: without
  them, and with no status, rule 3 would take it for a Linux machine. Do not put it into a profile
  that v1.3.0 or older still uses.

### The decision

Groups and hosted runners that do not offer **every** need are out. So are groups with no scale set
for the workflow's owner or repository ([`serves`](#groups-in-a-status)). Each remaining group is in one state:

| State | When |
| --- | --- |
| free | its machine is up and passes `accept`, the group is ready for this owner, and there is room |
| busy | the same, without room |
| off | no address gives a fresh status, the autoscaler does not work (a capacity of 0) or is not ready for this owner, or no runner is online |
| refused | the status is fresh, but `accept` is not true (e.g. on battery) |

The first row with a candidate wins:

| # | Candidate | `decision` |
| --- | --- | --- |
| 1 | a free group | `idle` |
| 2 | a hosted runner, if the quota has room | `fallback` |
| 3 | a busy group: GitHub queues the job there until a runner is free | `queue` |
| 4 | a group that is off: the job waits until the machine is back | `queue` |
| 5 | a refused group, with a warning: its autoscaler still takes the job, so it runs there at once | `queue` |
| 6 | a hosted runner without room, with a warning: GitHub may refuse to start the job | `fallback` |
| 7 | nothing offers the needs: **the action fails** and names the missing need | |

- **Between groups in one row:** the fewest offers that were not asked for, so an ordinary job takes
  an Android runner only when no plain one is in that row; in rows 3 to 5 then the largest weight (the
  group's `limit` or the machine's `capacity`, or its online runners); then profile order.
- **Between hosted runners:** the cheapest, then the fewest offers not asked for, then their order in
  the config.
- **Without `fallback_quota`** nobody knows what a hosted runner costs. With `when_busy: "fallback"`
  row 2 then always has room. With `"queue"` it moves behind row 3: a busy machine is preferred to a
  hosted runner, and a hosted runner to a machine that is off.

Because the number of extra offers comes before profile order, groups that are meant to be equal must
offer equally much: `linux, arm64` and `linux, amd64` are equal, `linux, arm64, docker` is not.

| Example | Needs | Result |
| --- | --- | --- |
| laptop and desktop free, profile `laptop, desktop` | `linux` | laptop |
| desktop's plain group full, its Android group has room | `linux` | desktop, Android group |
| Android group full, quota has room | `linux android` | hosted `linux` |
| Android group full, quota used up | `linux android` | queue on the Android group |
| everything off, quota used up | `linux` | queue on the first machine |
| laptop off, no hosted runner offers `xcode` | `xcode` | queue on the laptop |
| nobody offers it | `xcode-99` | fails: `nothing offers "xcode-99"` and the list of what is offered |

**Row 4 relies on GitHub.** A job that is queued for a scale set stays queued while the scale set's
autoscaler is away, and is handed to it once it connects again; GitHub fails a job that was queued for
24 hours. That needs an autoscaler that leaves its scale set registered when it stops.
[runscaler](https://github.com/ysya/runscaler) does (read in the source of 0.26). **It has not been
checked live yet** with a machine that really was off.

### The hosted quota

With `fallback_quota` a hosted runner is used only while the owner's included minutes last. The
quota is asked only when no group is free and a hosted runner offers the needs.

| Field | Description |
| --- | --- |
| `fallback_quota.included_usd` | The Actions compute your plan includes each month, in USD. GitHub counts it as money, not minutes: GitHub Free includes 12 USD, which is 2000 minutes of standard 2-core Linux (0.006 USD a minute). |
| `fallback_quota.reserve_usd` | Kept free, so jobs already running and the report's delay do not tip the owner over its limit. Default `0`. |

A hosted runner is allowed while *used* < `included_usd` − `reserve_usd`. *Used* is the gross
amount of this month's (UTC) Actions minutes in the owner's billing usage report (see
[Owners](#owners)), at each SKU's own price (e.g. arm64 Linux 0.005 USD a minute). Minutes
of the owner's public repositories are left out, since those are free; a repository the
token does not see as public counts. Storage is left out too. Any error reading the usage
or the public repositories counts as no room, with a warning in the log. The
report needs the token permission below, and the owner must be on GitHub's enhanced
billing platform.

For a **public repository** there is always room, since GitHub's standard runners are free there:
`GET /repos/{owner}/{repo}` has to answer `private: false`. Everything else, also an error, counts as
private.

```
runner-route: profile 'ci' tries: laptop, desktop; the job needs linux
  hosted quota: 11.1 of 12 USD used this month (reserve 1.2 USD): no room
  laptop: skipped, its 2 online runner(s) are busy
  all busy; queued on desktop (4 online runner(s))
runner-route: target=desktop group=desktop runner=["self-hosted","desktop-box"] decision=queue
```

### Estimated finish times

A free slot says little: a machine with room can be so loaded that another one is done first. With `estimate` the action asks
a service when each candidate would finish the job. [Switchyard](../../apps/switchyard/README.md#estimated-finish-times) (0.5 and later) answers:

```json
"report_url": "http://panel.example.com/decisions",
"estimate": { "mode": "shadow", "url": "http://panel.example.com/estimate" }
```

| `mode` | Who decides |
| --- | --- |
| `off` (default) | [the rules](#the-decision); nothing is asked |
| `shadow` | the rules; what the estimates would have chosen is logged and reported |
| `on` | the estimates; the rules when there is no usable answer |

With `on`, the machine with the **shortest estimate** gets the job, even if it has to queue there while another one has a
free slot. Equal ones: the fewest offers not asked for, then profile order. A hosted runner gets it when a [source](#sources) joins.

```
runner-route: profile 'ci' tries: laptop, desktop; the job needs linux
  estimate for laptop: 800 s (waits 8 s, then 240 s × 3.3; history)
  estimate for desktop: 425 s (waits 95 s, then 300 s × 1.1; elsewhere)
  desktop: chosen, estimated to be done first, in 425 s
```

- **No usable answer** is: none within 3 seconds, not `200`, not the expected JSON, or no estimate for a candidate that is up. The rules
  then decide exactly as with `off`; the log and the report say why.
- A machine that is off or refused is not considered. If all are and no source joins, the rules decide where the job waits.
- **Which job** a decision is for is learned from earlier runs, which needs `report_url`. Name them in the input `job` when two routes of
  one workflow choose the same runner: the names as shown on the run, without what a matrix adds.
- No token is sent. The request has the names of the repo, the workflow and its jobs, and the labels.

#### Sources

A source says which runners may take jobs up to which amount a month, and when it joins. Without `sources` the defaults apply,
here for 12 USD included and a reserve of 1:

```json
"sources": {
  "own":           { "runners": "targets" },
  "included":      { "runners": "hosted", "monthly_usd": 6, "joins": { "slower_than": 3, "saves_minutes": 4 } },
  "included_rest": { "runners": "hosted", "monthly_usd": 5, "joins": { "own_full": true } },
  "paid":          { "runners": "hosted", "monthly_usd": 0, "joins": { "slower_than": 5 } }
}
```

So the first half of the included quota is used when every own machine would take more than 3 times the job's normal duration
and a hosted runner is done at least 4 minutes earlier; the rest, up to the reserve, when no own machine has a free slot; and nothing is
paid. Write only what differs. This adds up to 20 USD of paid minutes a month, for jobs that every own machine would slow down more than 5 times:

```json
"sources": { "paid": { "monthly_usd": 20 } }
```

| Field | Description |
| --- | --- |
| `runners` | `"targets"` or `"hosted"`. Needed for a source with another name than the four. |
| `monthly_usd` | How much of the month's use the source is for. The amounts are stacked in this order, your own sources last. `0` is off, `null` no limit. |
| `joins.slower_than` | Every own machine's estimate is more than this many times the normal duration, and the hosted one is shorter |
| `joins.saves_minutes` | The hosted estimate is at least this much shorter than the best own one |
| `joins.own_full` | `true`: no own machine that is up has a free slot |

- All conditions of `joins` must hold; `null` takes one of the defaults away. A source without any never joins, except when no own machine is up: then
  no condition counts, only the amount.
- **Below half of the quota,** full machines alone are no reason for a hosted runner: the job queues while that is estimated to be quick enough. To
  change that, set `included.monthly_usd` to `0`; `included_rest` then has the whole quota.
- **Without `fallback_quota`** hosted runners join when the own ones are full with `when_busy: "fallback"`, and never with `"queue"`.
- **The month's use** is that of [the hosted quota](#the-hosted-quota). The report lags by hours, so for the last 3 days the
  minutes Switchyard saw count where they are more, at `usd_per_minute`. If the report cannot be read, no source with a limit joins.
- **An amount is where new jobs stop, not a hard cap:** running jobs go on, and Switchyard sees only the repos it watches. Set a budget
  at GitHub as well before you allow paid minutes.
- For a public repository standard runners are free, so no amount counts.

### Autoscaled runners

With an autoscaler (GitHub runner scale sets and the tools built on them), a runner is
created only once GitHub has assigned a job, so the runner list never shows one waiting
idle. For such a machine, let its status report the load, and give the target a `free` rule or the
status [groups](#groups-in-a-status):

```json
{ "time": 1766150000, "power": "ac", "busy": 3, "capacity": 8 }
```

The machine has room when `free` (rounded down) is above 0; the runner list is not read for it. A
capacity of 0 means that its autoscaler does not work: the machine is then off, not busy, although it
answers. A status that gives no number for a rule counts as off too. Targets with and without `free`
can be mixed in one profile.

If one machine serves several owners (a scale set each), let `busy` count every owner's
jobs: then each owner's route sees the machine's shared capacity.

### A status endpoint

The machine (or something next to it) writes a small JSON file every few seconds, and a
web server the route runner can reach serves it. [Switchyard](../../apps/switchyard) does both for
several machines. All targets are read at the same time.

```json
{ "time": 1766150000, "power": "ac", "network": "office" }
```

`max_age` catches a machine that is asleep or gone: its file stops changing. `accept` holds
the rule, e.g. `.power == "ac"`, or `.power == "ac" and .network != "metered"`. A rule
that errors on the answer (e.g. `test` on a missing field) counts as not `true`.

#### Groups in a status

A status may have `groups`, next to the fields the rules read. Switchyard and its agent send them:

```json
{
  "time": 1766150000, "power": "ac", "busy": 3, "capacity": 8,
  "groups": [
    { "name": "linux", "labels": ["self-hosted", "desktop-box"], "offers": ["linux", "amd64"],
      "busy": 3, "limit": 8,
      "serves": [{ "scope": "your-org", "ready": true }, { "scope": "alice/app", "ready": true }] },
    { "name": "android", "labels": ["self-hosted", "desktop-box-android"], "offers": ["linux", "amd64", "android"],
      "busy": 0, "limit": 2, "serves": [{ "scope": "your-org", "ready": true }] }
  ]
}
```

| Field | Meaning |
| --- | --- |
| `name`, `labels`, `offers` | Required; a group without one of them is left out |
| `busy`, `limit` | Optional: its running jobs, and how many it runs at a time |
| `serves` | Optional: the organizations and repositories it has a scale set for, and whether each is connected to GitHub. Without it the group serves everyone. A group with no scale set for a repository would leave its job queued until GitHub gives up, so it is not considered. |

An empty `groups` means that the machine offers nothing.

#### Backup addresses

When one service answers for every machine, it is a single point of failure. `backup_urls`
names other places that serve the same status, e.g. the machine itself:

```json
"status": {
  "url": "http://panel.example.com/status/laptop.json",
  "backup_urls": ["http://laptop.example.com/status.json"],
  "accept": ".power == \"ac\""
}
```

- The next address is asked only when one gives no **usable** status: no answer within 5
  seconds, not `200`, not a JSON object, no numeric `time`, or older than `max_age`.
- The first usable status is final. If `accept` or `free` then rules the target out, no
  other address is asked.
- `max_age`, `accept`, `free` and `capacity` apply to every address, so all of them must
  serve the fields the rules read. `groups` may be missing in some, see
  [Where offers come from](#where-offers-come-from).
- Each address that hangs costs up to 5 seconds. Targets are read at the same time, so two
  addresses each cost at worst 10 seconds, however many targets there are.

The log counts the backups from 1 and does not show their URLs:

```
  laptop: status read from backup 1, because its status endpoint did not answer (curl exit 7)
  laptop/linux: chosen
```

Versions up to v1.2.0 ignore `backup_urls` and read only `url`.

### Reporting the decision

With `report_url`, the action posts what it decided, also when it fails. Switchyard shows it with
the jobs that wait.

```json
{ "repo": "your-org/app", "run_id": 123, "run_attempt": 1, "profile": "ci", "needs": ["linux", "android"],
  "target": "desktop", "group": "android", "runner": ["self-hosted", "desktop-box-android"],
  "decision": "queue", "reason": "all busy; queued on desktop/android (capacity 2)" }
```

Since 1.5 it also has `workflow`, `route_job` and `jobs` (the input `job`), and with `estimate` the comparison:

```json
"estimate": { "mode": "shadow", "id": "k3v9", "rules": "desktop/android", "choice": "laptop/android", "source": "own" }
```

`unused` in it says why there was no usable answer. When nothing offers the needs, `decision` is `none` and `runner` is empty. It waits 2 seconds at most
and sends no token. A failure is one line in the log and changes nothing.

### Upgrading from 1.4

Change the version in `uses`. Without `estimate` in the config every decision is the same, and nothing more is asked;
only the report has the workflow's and the route job's name besides. For estimates, update Switchyard first, set `shadow` for some days, look
at its Routing page, then set `on`.

### Upgrading from 1.3

Change the version in `uses`; inputs, outputs and the config keep their meaning, and a job without
`needs` needs `linux`. With an unchanged config two results differ, both on purpose:

- With `when_busy: "queue"` and a used-up quota, a job waits for a machine that is **off** instead of
  going to a hosted runner that does not start. The quota is asked in that case too.
- A job of a **public repository** no longer queues because of the quota.

Every target of the profile is read now, not only those up to the first free one.

## Owners

The action asks `GET /users/{owner}` once whether the owner is an organization or a
personal account, then reads:

| | Organization | Personal account |
| --- | --- | --- |
| Runners | `GET /orgs/{org}/actions/runners` | `GET /repos/{owner}/{repo}/actions/runners` of the workflow's repository (a personal account has no account-wide runners: they register per repository) |
| Billing usage (`fallback_quota`) | `GET /organizations/{org}/settings/billing/usage` | `GET /users/{owner}/settings/billing/usage` |
| The workflow's repository (is it public?; `fallback_quota`) | `GET /repos/{owner}/{repo}` | the same |
| Public repositories (left out of the usage) | `GET /orgs/{org}/repos?type=public` | `GET /users/{owner}/repos?type=owner`, those with `private: false` |
| Token | fine-grained: organization permission *Self-hosted runners: read* (classic: `admin:org`); with `fallback_quota` also *Administration: read*, and the token's user must be an org owner | fine-grained, resource owner the account, the repository selected: repository permission *Administration: read*; with `fallback_quota` also the account permission *Plan: read* |

An unknown owner (404) fails the action. If the lookup fails otherwise (network, 5xx), a
warning is logged and the owner is taken as an organization.

GitHub ties each runner to one scope (an organization or a repository), so the route
runner itself is registered per scope too: for each organization or personal repository
that routes jobs, one small route runner (or a few) with that scope's token and the same
label, sharing one config. The workflows stay the same for every owner.

## Requirements

The runner that runs the action needs `bash`, `curl` (7.55 or later) and `jq` (1.6 or
later). GitHub's hosted runners and most runner images have them. It also needs to reach
the GitHub API and the status URLs.

## Development

```sh
pnpm nx run runner-route:test   # bash test/run.sh: stubbed API and status endpoints, no network
pnpm nx run runner-route:lint   # shellcheck
```

The tests put a stub `curl` (`test/stub/curl`) on `PATH` that answers from fixture files,
so they run offline on Linux, macOS and Git Bash on Windows. The
[check workflow](../../.github/workflows/runner-route.check.yml) also runs the action
itself against the stub and uses its output as `runs-on`.

Layout: `action.yml` (inputs, outputs, one bash step) → `src/route.sh` (the decision)
→ `src/lib/` (`config.sh` validation, `needs.sh` the input, `owner.sh` the owner's kind and
endpoints, `runners.sh` the runner list, `status.sh` the status endpoint, `groups.sh` one target's
groups and their state, `hosted.sh` and `quota.sh` the hosted runners, `choice.sh` the decision
table, `estimate.sh` and `sources.sh` the estimated finish times, `report.sh`, `api.sh` GitHub API calls, `log.sh`).

## Releases

Tags `runner-route-v<semver>`. Pin a tag, e.g. `@runner-route-v1.5.0`; a release never
moves an existing tag. Breaking changes to inputs, outputs or the config raise the major
version.

## License

MIT, like the [repository](../../LICENSE).

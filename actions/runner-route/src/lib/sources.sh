# shellcheck shell=bash
# The sources a job can be sent to, for the estimated finish times (estimate.sh). Every kind of
# runner has the same shape: `targets` and `hosted` say what it offers and its price, a source its
# monthly limit and when it joins. DESIGN.md of apps/switchyard has the reasons.

# Every problem of `estimate` and `sources` in a parsed config, one per line (see config.sh).
# shellcheck disable=SC2016,SC2034 # a jq program, not a shell string; read by config.sh
SOURCES_PROBLEMS_JQ='
def number_ok($least): type == "number" and . >= $least;
def estimate_problems:
  if has("estimate") | not then empty
  elif (.estimate | type) != "object" then "estimate must be an object"
  else .estimate
    | (if (has("mode") | not) or (.mode | IN("off", "shadow", "on")) then empty
       else "estimate.mode must be \"off\", \"shadow\" or \"on\"" end),
      (if (.mode // "off") == "off" and (has("url") | not) then empty
       elif .url | type == "string" and test("^https?://") then empty
       else "estimate.url must be an http(s) URL" end)
  end;
def source_problems:
  if has("sources") | not then empty
  elif (.sources | type) != "object" then "sources must be an object"
  else .sources | to_entries[] | "sources.\(.key)" as $at | .key as $name | .value
    | if type != "object" then "\($at) must be an object" else
        (if (has("runners") | not) and ($name | IN("own", "included", "included_rest", "paid")) then empty
         elif .runners | IN("targets", "hosted") then empty
         else "\($at).runners must be \"targets\" or \"hosted\"" end),
        (if .monthly_usd == null or (.monthly_usd | number_ok(0)) then empty
         else "\($at).monthly_usd must be a number of USD (0 or more), or null for no limit" end),
        (if (has("joins") | not) then empty
         elif (.joins | type) != "object" then "\($at).joins must be an object"
         else .joins | to_entries[]
           | select(.value != null)
           | if .key == "slower_than" or .key == "saves_minutes" then
               (select(.value | number_ok(0) | not) | "\($at).joins.\(.key) must be a number (0 or more)")
             elif .key == "own_full" then
               (select(.value | type != "boolean") | "\($at).joins.own_full must be true or false")
             else "\($at).joins has an unknown condition: \(.key)" end
         end)
      end
  end;'

# Fills the defaults in: `estimate` {mode, url}, and `sources` as a list in order of preference,
#   {name, runners, from, to, joins}
# where from and to are the part of the month's USD that the source is for: limits are stacked in
# this order. A source without a limit is from 0 to null. One of machines has neither. Without `fallback_quota` the
# defaults do what the rules do: hosted runners join when the machines are full, or never when
# jobs may queue.
# shellcheck disable=SC2016,SC2034
SOURCES_DEFAULTS_JQ='
def fill_sources:
  .estimate = ({mode: "off", url: ""} + (.estimate // {}))
  | (.fallback_quota | if . then ([.included_usd - .reserve_usd, 0] | max) else null end) as $limit
  | (if $limit then {first: ([.fallback_quota.included_usd / 2, $limit] | min), rest: $limit}
     elif .when_busy == "fallback" then {first: 0, rest: null}
     else {first: 0, rest: 0} end) as $default
  | (.sources // {}) as $own
  | (({
      own: {runners: "targets"},
      included: {runners: "hosted", monthly_usd: $default.first, joins: {slower_than: 3, saves_minutes: 4}},
      included_rest: {runners: "hosted", joins: {own_full: true}},
      paid: {runners: "hosted", monthly_usd: 0, joins: {slower_than: 5}}
    } * $own)
    # What is left of the included quota after the first source, unless the config says how much.
    | if $own.included_rest // {} | has("monthly_usd") then .
      else .included_rest.monthly_usd = (if $default.rest == null or .included.monthly_usd == null then null
         else [$default.rest - .included.monthly_usd, 0] | max end) end) as $sources
  | .sources = (reduce ($sources | to_entries[]) as $s ({at: 0, all: []};
      ($s.value | {name: $s.key, runners, joins: ((.joins // {}) | with_entries(select(.value != null and .value != false)))}) as $row
      | if $row.runners == "targets" then .all += [$row]
        elif $s.value.monthly_usd == null then .all += [$row + {from: 0, to: null}]
        else (.at + $s.value.monthly_usd) as $to
          | .all += [$row + {from: .at, to: $to}]
          | .at = $to
        end) | .all);'

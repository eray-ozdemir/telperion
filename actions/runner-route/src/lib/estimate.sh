# shellcheck shell=bash
# The choice by estimated finish times. Switchyard (apps/switchyard) says when each candidate would
# finish the job; which source it is sent to is decided here, by the `sources` of the config
# (sources.sh). Whatever goes wrong, the rules (choice.sh) decide.

# Prints the candidates as JSON, given the needs $1, the groups $2 and the hosted runners $3:
# everything that offers the needs, in the order in which equal estimates are taken. `up` is false
# for a group that takes no jobs now: only what the job normally takes there matters.
estimate_candidates() {
  jq -nc --argjson needs "$1" --argjson groups "$2" --argjson hosted "$3" '
    [ ($groups[] | select(.served) | . + {kind: "group", price: 0, up: (.state == "free" or .state == "busy")}),
      ($hosted[] | . + {kind: "hosted", up: true}) ]
    | to_entries
    | map(select($needs - .value.offers == []))
    | sort_by([.value.price, (.value.offers - $needs | length), .key])
    | map(.value) | .[0:32]'
}

# Asks URL $1 with the request $2 (JSON) for estimates and writes the answer to file $3. $4 the
# candidates. Prints why the answer cannot be used and fails, or prints nothing. A group that is
# up but has no estimate makes it unusable: what is left would be favoured.
estimate_ask() {
  local url="$1" out="$3" code rc=0 missing
  code="$(curl -sS --max-time "${RUNNER_ROUTE_ESTIMATE_TIMEOUT:-3}" -o "$out" -w '%{http_code}' \
    -H 'Content-Type: application/json' --data-binary "$2" "$url" 2>/dev/null)" || rc=$?
  if [ "$rc" -ne 0 ]; then
    printf 'no answer (curl exit %s)\n' "$rc"
    return 1
  fi
  if [ "$code" != 200 ]; then
    printf 'HTTP %s\n' "$code"
    return 1
  fi
  # Slurped, because jq 1.6 exits with 0 on an empty file even with -e.
  if ! jq -es 'length == 1 and (.[0] | type == "object" and (.candidates | type) == "array" and (.normal_seconds | type) == "number"
      and all(.candidates[]; type == "object" and (.name | type) == "string"))' "$out" >/dev/null 2>&1; then
    printf 'not the expected JSON\n'
    return 1
  fi
  missing="$(jq -r --argjson candidates "$4" '
    [.candidates[] | select(.estimate_seconds | type == "number") | .name] as $known
    | [$candidates[] | select(.up) | .name] - $known | join(", ")' "$out")"
  if [ -n "$missing" ]; then
    printf 'none for %s\n' "$missing"
    return 1
  fi
}

# Prints what the estimates in file $1 say, given the candidates $2 and the sources $3:
#   {own: the machine that is done first, wants: [{source, from, to, name}]}
# where wants are the sources that would take the job if there is money left, the first one first.
# Without a machine that is up, `own` is null and every condition on the machines holds.
estimate_judge() {
  jq -c --argjson candidates "$2" --argjson sources "$3" '
    . as $answer
    | (.candidates | map({key: .name, value: .}) | from_entries) as $by_name
    | [$candidates[] | select(.up) | . + ($by_name[.name] | {seconds: .estimate_seconds, free: (.free == true)})] as $up
    | [$up[] | select(.kind == "group")] as $groups
    | ($groups | min_by(.seconds)) as $own
    | ([$up[] | select(.kind == "hosted")][0]) as $hosted
    | {own: ($own.name // null), wants: [
        $sources[] | select(.runners == "hosted" and $hosted != null)
        | .joins as $j
        | select($own == null or (
            (($j | has("own_full") | not) or all($groups[]; .free | not))
            and (($j | has("slower_than") | not) or ($own.seconds > $j.slower_than * $answer.normal_seconds and $hosted.seconds < $own.seconds))
            and (($j | has("saves_minutes") | not) or ($own.seconds - $hosted.seconds >= $j.saves_minutes * 60))
            and $j != {}))
        | {source: .name, from, to, name: $hosted.name}]}' "$1"
}

# Prints the wanted source with money left, null when none has, given the judgement $1, the scope
# $2, the API URL $3, the auth header file $4, the work directory $5, the hosted runners $6 and the
# answer file $7. The billing report is read only for a source with a limit.
estimate_afford() {
  local wants used
  wants="$(jq -c .wants <<<"$1")"
  [ "$wants" != "[]" ] || { printf 'null\n'; return 0; }
  if hosted_is_free "$2" "$3" "$4" "$5"; then
    jq -c '.[0]' <<<"$wants"
    return 0
  fi
  wants="$(jq -c 'map(select(.from != .to))' <<<"$wants")" # those that are not switched off
  if [ "$wants" = "[]" ]; then
    printf 'null\n'
  elif jq -e '.[0] | .from == 0 and .to == null' <<<"$wants" >/dev/null; then
    jq -c '.[0]' <<<"$wants"
  elif used="$(quota_used "$2" "$4" "$5" "$6" "$7")"; then
    log_info "  estimate: hosted runners used $(jq -n --argjson u "$used" '$u * 100 | round / 100') USD this month, with what Switchyard saw"
    jq -c --argjson used "$used" '[.[] | select(.from <= $used and (.to == null or $used < .to))][0]' <<<"$wants"
  else
    jq -c '[.[] | select(.to == null)][0]' <<<"$wants"
  fi
}

# Prints one line for each candidate with its estimate in file $1. $2 the candidates.
estimate_log() {
  jq -r --argjson candidates "$2" '
    (.candidates | map({key: .name, value: .}) | from_entries) as $by_name
    | $candidates[] | select(.up) | $by_name[.name]
    | "  estimate for \(.name): \(.estimate_seconds) s (waits \(.wait_seconds) s, then \(.normal_seconds) s × \(.slowdown); \(.basis))"' "$1"
}

# Chooses by the estimates. $1 the config, $2 the needs, $3 the groups, $4 the hosted runners, $5
# the job as {repo, run_id, run_attempt, workflow, route_job, profile, jobs}, $6 what the rules
# chose (a candidate or null), $7 the scope, $8 the API URL, $9 the auth header file, $10 the work
# directory. Prints {mode, id, rules, choice, source, unused, chosen, reason}: `choice` the name of
# the candidate `chosen`, "" when the rules have to decide, `unused` why. Nothing while it is off.
estimate_choose() {
  local config="$1" needs="$2" hosted="$4" rules="$6" scope="$7" work="${10}"
  local mode candidates request answer="${10}/estimate.json" unused="" judged afforded
  mode="$(jq -r .estimate.mode <<<"$config")"
  [ "$mode" != off ] && [ "$rules" != null ] || return 0

  candidates="$(estimate_candidates "$needs" "$3" "$hosted")"
  # In shadow mode the job goes where the rules say, so that is the slot to hold.
  request="$(jq -nc --argjson job "$5" --argjson needs "$needs" --argjson candidates "$candidates" --argjson rules "$rules" --arg mode "$mode" '
    $job + {needs: $needs, reserve: (if $mode == "shadow" then $rules.name else "" end),
      candidates: [$candidates[] | {name, runner: ([.runner] | flatten)} + (if .up then {} else {off: true} end)]}')"
  if ! unused="$(estimate_ask "$(jq -r .estimate.url <<<"$config")" "$request" "$answer" "$candidates")"; then
    log_info "  no estimate, so the rules decide: $unused"
    estimate_result "$mode" "" "$rules" null null "$candidates" "$unused" null
    return 0
  fi
  estimate_log "$answer" "$candidates" >&2
  judged="$(estimate_judge "$answer" "$candidates" "$(jq -c .sources <<<"$config")")"
  afforded="$(estimate_afford "$judged" "$scope" "$8" "$9" "$work" "$hosted" "$answer")"
  estimate_result "$mode" "$(jq -r '.id // "" | strings' "$answer")" "$rules" "$judged" "$afforded" "$candidates" \
    "no machine is up, and no other source joins" "$(jq -c '.candidates' "$answer")"
}

# Puts the result of estimate_choose together: $1 the mode, $2 the answer's id, $3 the rules'
# choice, $4 the judgement, $5 the source that joins, $6 the candidates, $7 why nothing is chosen,
# if nothing is, $8 the estimates.
estimate_result() {
  jq -nc --arg mode "$1" --arg id "$2" --argjson rules "$3" --argjson judged "$4" --argjson joins "$5" \
    --argjson candidates "$6" --arg unused "$7" --argjson estimates "$8" '
    def seconds($name): [$estimates[]? | select(.name == $name) | .estimate_seconds][0];
    ($joins.name // $judged.own // "") as $choice
    | {mode: $mode, id: $id, rules: $rules.name, choice: $choice,
       source: (if $choice == "" then "" elif $joins then $joins.source else "own" end),
       unused: (if $choice == "" then $unused else "" end),
       chosen: ([$candidates[] | select(.name == $choice)][0]),
       reason: (if $choice == "" then ""
         elif $joins == null then "estimated to be done first, in \(seconds($choice)) s"
         elif $judged.own == null then "no machine takes jobs now, and the source \($joins.source) joins"
         else "the source \($joins.source) joins: done in \(seconds($choice)) s, the best machine (\($judged.own)) in \(seconds($judged.own)) s" end)}'
}

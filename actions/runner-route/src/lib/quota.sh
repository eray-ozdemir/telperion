# shellcheck shell=bash
# The owner's GitHub-hosted Actions quota, for "fallback_quota": {"included_usd", "reserve_usd"}.
#
# GitHub counts the compute included in a plan as money (GitHub Free: 12 USD a month, which
# is 2000 minutes of standard 2-core Linux at 0.006 USD), and each SKU at its own price
# (arm64 Linux 0.005, Windows 0.010, ...). So the used amount is the gross amount of the
# month's Actions minutes in the owner's billing usage report, without its public
# repositories, which are free. A repository the token cannot see as public counts.
# The public ones come from the scope's repository list, filtered on `private == false`.

# Reads what the owner used this month, once, into $3/billed.json: [{day, repo, usd}], without its
# public repositories. Fails, with a warning the first time, when it cannot be read. $1 the
# owner's scope (owner.sh), $2 auth header file, $3 work directory.
quota_read() {
  local work="$3"
  if [ ! -f "$work/billed.json" ] && [ ! -f "$work/billed.failed" ]; then
    quota_fetch "$1" "$2" "$work" || : >"$work/billed.failed"
  fi
  [ -f "$work/billed.json" ]
}

quota_fetch() {
  local scope="$1" header="$2" work="$3"
  local year month code rc=0 page=1 repos=() body
  local owner usage_url repos_url hint
  owner="$(jq -r .owner <<<"$scope")"
  usage_url="$(jq -r .usage_url <<<"$scope")"
  repos_url="$(jq -r .public_repos_url <<<"$scope")"
  hint="$(jq -r .billing_hint <<<"$scope")"

  year="$(date -u +%Y)"
  month="$((10#$(date -u +%m)))"
  code="$(api_get "$header" "$usage_url?year=$year&month=$month" "$work/usage.json")" || rc=$?
  if [ "$rc" -ne 0 ] || [ "$code" != "200" ] || ! jq -e '.usageItems | type == "array"' "$work/usage.json" >/dev/null 2>&1; then
    log_warn "could not read the billing usage of $owner ($( [ "$rc" -ne 0 ] && echo "curl exit $rc" || echo "HTTP $code")); counting the hosted quota as used up. The token needs $hint."
    return 1
  fi

  while :; do
    body="$work/public-repos-$page.json"
    rc=0
    code="$(api_get "$header" "$repos_url&per_page=100&page=$page" "$body")" || rc=$?
    if [ "$rc" -ne 0 ] || [ "$code" != "200" ] || ! jq -e 'type == "array"' "$body" >/dev/null 2>&1; then
      log_warn "could not list the public repositories of $owner; counting the hosted quota as used up"
      return 1
    fi
    repos+=("$body")
    [ "$(jq length "$body")" -eq 100 ] && [ "$page" -lt 50 ] || break
    page=$((page + 1))
  done
  jq -s '[.[][] | select(.private == false) | .name]' "${repos[@]}" >"$work/public-names.json"

  jq -c --slurpfile public "$work/public-names.json" '
    ($public[0] | map({key: ., value: true}) | from_entries) as $public
    | [.usageItems[]
       | select((.product | ascii_downcase) == "actions"
                and (.unitType | ascii_downcase) == "minutes"
                and ($public[.repositoryName // ""] | not))
       | {day: (.date // "" | tostring | .[0:10]), repo: (.repositoryName // ""), usd: (.grossAmount // 0)}]' \
    "$work/usage.json" >"$work/billed.tmp" && mv "$work/billed.tmp" "$work/billed.json"
}

# Succeeds when the quota $2 (fallback_quota, defaults filled in) has room this month:
# used < included_usd - reserve_usd. Logs the numbers. Any error reading the usage counts
# as no room, with a warning. $1 the owner's scope (owner.sh), $2 the quota, $3 auth
# header file, $4 work directory.
quota_has_room() {
  local quota="$2" work="$4" verdict used_usd included reserve
  quota_read "$1" "$3" "$work" || return 1
  verdict="$(jq -r --argjson q "$quota" '(map(.usd) | add // 0) as $used
    | ($q.included_usd - $q.reserve_usd) as $limit
    | "\(if $used < $limit then "room" else "full" end) \($used * 100 | round / 100) \($q.included_usd) \($q.reserve_usd)"' "$work/billed.json")"
  read -r verdict used_usd included reserve <<<"$verdict"
  log_info "  hosted quota: $used_usd of $included USD used this month (reserve $reserve USD): $( [ "$verdict" = room ] && echo "has room" || echo "no room")"
  [ "$verdict" = room ]
}

# Prints the USD used this month as far as anybody knows: GitHub's report can lag by hours, so for
# each of the last days it is the larger of what it says and what Switchyard saw. $1 to $3 as in
# quota_read, $4 the hosted runners (config), $5 a file with an estimate's answer. Minutes on a
# runner that is not in the config count at the highest price in it.
quota_used() {
  quota_read "$1" "$2" "$3" || return 1
  jq -r --argjson hosted "$4" --arg month "$(date -u +%Y-%m)" --slurpfile answer "$5" --slurpfile public "$3/public-names.json" '
    def labels: [.] | flatten | map(ascii_downcase) | sort;
    ($public[0] | map({key: ., value: true}) | from_entries) as $public
    | . as $billed
    | ([$hosted[].price] | max // 0) as $most
    | [$answer[0].hosted // [] | .[] | . as $h
       | ($h.repo | split("/") | last) as $repo
       | select(($h.day | startswith($month)) and ($public[$repo] | not))
       | {day: $h.day, usd: ($h.minutes * ([$hosted[] | select((.runner | labels) == ($h.runner | labels)) | .price][0] // $most))}] as $seen
    | (($billed | map(.usd) | add // 0)
       + ([$seen | group_by(.day)[] | .[0].day as $day
           | (map(.usd) | add) - ([$billed[] | select(.day == $day) | .usd] | add // 0) | select(. > 0)] | add // 0))
    | . * 10000 | round / 10000' "$3/billed.json"
}

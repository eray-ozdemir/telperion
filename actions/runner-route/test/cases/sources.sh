# shellcheck shell=bash disable=SC2034,SC2154 # variables shared between the test files
# Which source gets a job by its estimates: see estimate.sh for the config. With 12 USD included and
# 1 in reserve, `included` is for the first 6 USD, `included_rest` for the next 5.

# used <USD>: this month's use, on day 1 of another month so that nothing is added to it.
used() {
  serve_usage "$(usage_item app-one "Actions Linux" "$1" 1)"
  serve_public_repos
}

HOSTED='"ubuntu-latest"'
LAPTOP='["self-hosted","laptop-box"]'

test_sources_included_joins_when_all_machines_are_much_slower() {
  estimate_config on
  machines 0 0
  answer 240 800 900 400
  used 5.9
  estimated
  assert_chosen linux "$HOSTED" fallback
  assert_log "the source included joins: done in 400 s, the best machine (laptop) in 800 s"
  assert_eq "source" "$(posted decisions .estimate.source)" '"included"'
}

test_sources_included_needs_three_times_the_normal() {
  estimate_config on
  machines 0 0
  answer 240 720 900 60
  used 1
  estimated
  assert_chosen laptop "$LAPTOP" idle
}

test_sources_included_needs_to_save_four_minutes() {
  estimate_config on
  machines 0 0
  answer 60 300 900 61
  used 1
  estimated
  assert_chosen laptop "$LAPTOP" idle
  answer 60 300 900 60
  estimated
  assert_chosen linux "$HOSTED" fallback
}

test_sources_one_fast_machine_keeps_the_job() {
  estimate_config on
  machines 0 0
  answer 240 2000 700 250
  used 1
  estimated
  assert_chosen desktop '["self-hosted","desktop-box"]' idle
}

test_sources_from_half_on_only_full_machines_let_it_go() {
  estimate_config on
  machines 0 0
  answer 240 800 900 400
  used 6
  estimated
  assert_chosen laptop "$LAPTOP" idle
  machines 4 4
  answer 240 300 900 400 '.candidates[:2][].free = false'
  estimated
  assert_chosen linux "$HOSTED" fallback
  assert_eq "source" "$(posted decisions .estimate.source)" '"included_rest"'
}

test_sources_below_half_a_full_machine_can_still_be_the_best() {
  estimate_config on
  machines 4 4
  answer 240 300 900 250 '.candidates[:2][].free = false'
  used 2
  estimated
  assert_chosen laptop "$LAPTOP" queue
}

test_sources_paid_is_off_without_a_budget() {
  estimate_config on
  machines 4 4
  answer 60 9000 9000 60 '.candidates[:2][].free = false'
  used 11
  estimated
  assert_chosen laptop "$LAPTOP" queue
}

test_sources_paid_joins_within_its_budget() {
  estimate_config on '.sources.paid.monthly_usd = 20'
  machines 4 4
  answer 60 301 9000 60 '.candidates[:2][].free = false'
  used 11
  estimated
  assert_chosen linux "$HOSTED" fallback
  assert_eq "source" "$(posted decisions .estimate.source)" '"paid"'
  answer 60 300 9000 60 '.candidates[:2][].free = false'
  estimated
  assert_chosen laptop "$LAPTOP" queue
}

test_sources_paid_stops_at_its_budget() {
  estimate_config on '.sources.paid.monthly_usd = 20'
  machines 4 4
  answer 60 9000 9000 60
  used 31
  estimated
  assert_chosen laptop "$LAPTOP" queue
}

test_sources_every_number_can_be_changed() {
  estimate_config on '.sources = {included: {monthly_usd: 2, joins: {slower_than: 1.5, saves_minutes: null}}}'
  machines 0 0
  answer 100 151 900 150
  used 1.9
  estimated
  assert_chosen linux "$HOSTED" fallback
  : >"$STUB_DIR/routes" # the first route wins
  estimate_config on '.sources = {included: {monthly_usd: 2, joins: {slower_than: 1.5, saves_minutes: null}}}'
  machines 0 0
  answer 100 151 900 150
  used 2
  estimated
  assert_chosen laptop "$LAPTOP" idle
}

test_sources_of_ones_own_come_last() {
  estimate_config on '.sources = {included: {monthly_usd: 0}, included_rest: {monthly_usd: 0}, friday: {runners: "hosted", monthly_usd: null, joins: {slower_than: 2}}}'
  machines 0 0
  answer 100 201 900 150
  estimated
  assert_chosen linux "$HOSTED" fallback
  assert_eq "source" "$(posted decisions .estimate.source)" '"friday"'
  assert_eq "billing calls" "$(grep -c billing "$STUB_DIR/calls")" 0
}

test_sources_an_unreadable_bill_counts_as_used_up() {
  estimate_config on '.sources.paid.monthly_usd = 20'
  machines 0 0
  answer 60 9000 9000 60
  estimated
  assert_chosen laptop "$LAPTOP" idle
  assert_log "counting the hosted quota as used up"
}

test_sources_a_public_repository_pays_nothing() {
  estimate_config on
  machines 0 0
  answer 240 800 900 400
  printf '{"private": false}' >"$STUB_DIR/repo.json"
  route "$API/repos/$REPO" repo.json
  estimated
  assert_chosen linux "$HOSTED" fallback
  assert_eq "billing calls" "$(grep -c billing "$STUB_DIR/calls")" 0
}

test_sources_count_what_the_bill_does_not_show_yet() {
  estimate_config on
  machines 0 0
  used 5.9
  # 100 minutes today at 0.006 USD, of which the bill knows nothing.
  local seen
  seen="$(jq -nc --arg d "$(date -u +%Y-%m-%d)" '[{day: $d, repo: "acme/app", runner: ["ubuntu-latest"], minutes: 100}]')"
  answer 240 800 900 400 ".hosted = $seen"
  if [ "$(date -u +%Y-%m-%d)" = 2026-01-01 ]; then return; fi # the day of the stubbed bill
  estimated
  assert_chosen laptop "$LAPTOP" idle
  assert_log "used 6.5 USD this month"
}

test_sources_minutes_of_public_repositories_and_other_months_are_free() {
  estimate_config on
  machines 0 0
  serve_usage "$(usage_item app-one "Actions Linux" 5.9 1)"
  serve_public_repos website
  local seen
  seen="$(jq -nc --arg d "$(date -u +%Y-%m-%d)" '[{day: $d, repo: "acme/website", runner: ["ubuntu-latest"], minutes: 100},
    {day: "2020-01-31", repo: "acme/app", runner: ["ubuntu-latest"], minutes: 100}]')"
  answer 240 800 900 400 ".hosted = $seen"
  estimated
  assert_chosen linux "$HOSTED" fallback
}

test_sources_join_when_every_machine_is_off() {
  estimate_config on
  used 1
  answer 240 null null 400
  estimated
  assert_chosen linux "$HOSTED" fallback
  assert_log "no machine takes jobs now, and the source included joins"
}

test_sources_without_a_quota_follow_when_busy() {
  estimate_config on 'del(.fallback_quota) | .when_busy = "fallback"'
  machines 4 4
  answer 240 300 900 400 '.candidates[:2][].free = false'
  estimated
  assert_chosen linux "$HOSTED" fallback
  jq '.when_busy = "queue"' "$STUB_DIR/config.json" >"$STUB_DIR/queue.json"
  estimated INPUT_CONFIG="$STUB_DIR/queue.json"
  assert_chosen laptop "$LAPTOP" queue
  assert_eq "billing calls" "$(grep -c billing "$STUB_DIR/calls")" 0
}

test_fails_on_bad_sources() {
  invalid_config '.estimate = {mode: "maybe"} | .sources = {
    cloud: {monthly_usd: -1, joins: {slower_then: 3}}, included: {joins: {slower_than: "3", own_full: 1}}, paid: 5}'
  assert_failed_with 'estimate.mode must be "off", "shadow" or "on"'
  assert_log "estimate.url must be an http(s) URL"
  assert_log 'sources.cloud.runners must be "targets" or "hosted"'
  assert_log "sources.cloud.monthly_usd must be a number of USD"
  assert_log "sources.cloud.joins has an unknown condition: slower_then"
  assert_log "sources.included.joins.slower_than must be a number"
  assert_log "sources.included.joins.own_full must be true or false"
  assert_log "sources.paid must be an object"
}

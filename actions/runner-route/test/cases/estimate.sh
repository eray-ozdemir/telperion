# shellcheck shell=bash disable=SC2034,SC2154 # variables shared between the test files
# The estimated finish times: modes, what is asked, and every way of not getting an answer.
# estimate_config: laptop and desktop (autoscaled, statuses at STATUS_URL and DESKTOP_URL), the
# hosted runner "linux" at 0.006 USD, 12 USD included with a reserve of 1.

ESTIMATE_URL="https://panel.example.test/estimate"
DECISIONS_URL="https://panel.example.test/decisions"
DESKTOP_URL="https://desktop.example.test/status.json"

# estimate_config <mode> [<jq filter on the config>]
estimate_config() {
  jq -n --arg mode "$1" --arg laptop "$STATUS_URL" --arg desktop "$DESKTOP_URL" --arg url "$ESTIMATE_URL" --arg report "$DECISIONS_URL" '{
    fallback: "ubuntu-latest", when_busy: "queue", fallback_quota: {included_usd: 12, reserve_usd: 1}, report_url: $report,
    hosted: {linux: {runs_on: "ubuntu-latest", offers: ["linux", "amd64", "android"], usd_per_minute: 0.006}},
    targets: {laptop: {labels: ["self-hosted", "laptop-box"], status: {url: $laptop, free: ".capacity - .busy", accept: ".power != \"battery\""}},
              desktop: {labels: ["self-hosted", "desktop-box"], status: {url: $desktop, free: ".capacity - .busy"}}},
    profiles: {default: ["laptop", "desktop"]},
    estimate: {mode: $mode, url: $url}} | '"${2:-.}" >"$STUB_DIR/config.json"
  printf '{}' >"$STUB_DIR/ok.json"
  route "$DECISIONS_URL" ok.json 204
  serve_runners
}

# machines <busy laptop> <busy desktop>: both of 4 slots, up.
machines() {
  status 5 '{"busy": '"$1"', "capacity": 4}'
  jq -n --argjson t "$(date +%s)" --argjson b "$2" '{time: $t, busy: $b, capacity: 4}' >"$STUB_DIR/desktop.json"
  route "$DESKTOP_URL" desktop.json
}

# answer <normal> <laptop> <desktop> <linux> [<jq filter>]: the estimates in seconds, null for none.
answer() {
  jq -n --argjson n "$1" --argjson l "$2" --argjson d "$3" --argjson h "$4" '
    def one($name; $s): {name: $name, free: true, wait_seconds: 5, normal_seconds: $n, slowdown: 1, basis: "history"} + (if $s then {estimate_seconds: $s} else {why: "?"} end);
    {id: "answer-1", time: 1, normal_seconds: $n, jobs: ["build"], candidates: [one("laptop"; $l), one("desktop"; $d), one("linux"; $h)]}
    | '"${5:-.}" >"$STUB_DIR/answer.json"
  route "$ESTIMATE_URL" answer.json
}

estimated() {
  run_action INPUT_CONFIG="$STUB_DIR/config.json" GITHUB_RUN_ID=77 GITHUB_WORKFLOW=CI GITHUB_JOB=route "$@"
}

posted() {
  jq -c "$2" "$STUB_DIR/posted-$1.json"
}

test_estimate_off_asks_nothing() {
  estimate_config off
  machines 0 0
  answer 60 900 60 60
  estimated
  assert_chosen laptop '["self-hosted","laptop-box"]' idle
  assert_eq "calls" "$(grep -c "^$ESTIMATE_URL" "$STUB_DIR/calls")" 0
  assert_eq "report" "$(posted decisions 'has("estimate")')" false
}

test_estimate_on_takes_the_machine_that_is_done_first() {
  estimate_config on
  machines 0 0
  answer 240 800 425 420
  estimated
  assert_chosen desktop '["self-hosted","desktop-box"]' idle
  assert_log "estimate for laptop: 800 s (waits 5 s, then 240 s × 1; history)"
  assert_eq "report" "$(posted decisions '[.workflow, .route_job, .estimate]')" \
    '["CI","route",{"mode":"on","id":"answer-1","rules":"laptop","choice":"desktop","source":"own"}]'
  assert_eq "reserve" "$(posted estimate '[.reserve, .run_id, .workflow, .route_job]')" '["",77,"CI","route"]'
  assert_eq "candidates" "$(posted estimate '.candidates')" \
    '[{"name":"laptop","runner":["self-hosted","laptop-box"]},{"name":"desktop","runner":["self-hosted","desktop-box"]},{"name":"linux","runner":["ubuntu-latest"]}]'
  assert_eq "no token" "$(grep -c "^$ESTIMATE_URL auth=no" "$STUB_DIR/calls")" 1
  assert_eq "billing calls" "$(grep -c billing "$STUB_DIR/calls")" 0
}

test_estimate_on_can_prefer_a_queue_to_a_free_machine() {
  estimate_config on
  machines 0 4
  answer 240 800 425 420
  estimated
  assert_chosen desktop '["self-hosted","desktop-box"]' queue
  assert_log "queued on desktop, estimated to be done first, in 425 s"
}

test_estimate_shadow_records_and_changes_nothing() {
  estimate_config shadow
  machines 0 0
  answer 240 800 425 420
  estimated
  assert_chosen laptop '["self-hosted","laptop-box"]' idle
  assert_log "estimate (shadow): desktop, estimated to be done first, in 425 s"
  assert_eq "report" "$(posted decisions '[.target, .estimate]')" \
    '["laptop",{"mode":"shadow","id":"answer-1","rules":"laptop","choice":"desktop","source":"own"}]'
  assert_eq "reserve" "$(posted estimate .reserve)" '"laptop"'
}

test_estimate_equal_ones_keep_the_order() {
  estimate_config on
  machines 0 0
  answer 240 300 300 420
  estimated
  assert_chosen laptop '["self-hosted","laptop-box"]' idle
}

# Without a usable answer the choice is that of the rules.
estimate_unusable() {
  estimated
  assert_chosen laptop '["self-hosted","laptop-box"]' idle
  assert_log "no estimate, so the rules decide: $1"
  assert_no_log "estimate (shadow)"
  assert_eq "report" "$(posted decisions .estimate)" "$(jq -nc --arg u "$1" '{mode: "on", rules: "laptop", unused: $u}')"
}

test_estimate_falls_back_when_switchyard_is_down() {
  estimate_config on
  machines 0 0
  estimate_unusable "no answer (curl exit 6)"
}

test_estimate_falls_back_on_a_timeout() {
  estimate_config on
  machines 0 0
  route "$ESTIMATE_URL" @exit:28
  estimate_unusable "no answer (curl exit 28)"
}

test_estimate_falls_back_on_an_old_switchyard() {
  estimate_config on
  machines 0 0
  route "$ESTIMATE_URL" ok.json 404
  estimate_unusable "HTTP 404"
}

test_estimate_falls_back_on_other_json() {
  estimate_config on
  machines 0 0
  route "$ESTIMATE_URL" ok.json
  estimate_unusable "not the expected JSON"
}

test_estimate_falls_back_when_a_machine_that_is_up_has_none() {
  estimate_config on
  machines 0 0
  answer 240 null 425 420
  estimate_unusable "none for laptop"
}

test_estimate_knows_that_a_machine_takes_no_jobs() {
  estimate_config on
  machines 0 0
  status 5 '{"busy": 0, "capacity": 4, "power": "battery"}'
  answer 240 null 425 420
  estimated
  assert_chosen desktop '["self-hosted","desktop-box"]' idle
  assert_eq "off" "$(posted estimate '[.candidates[] | .off]')" '[true,null,null]'
}

test_estimate_leaves_a_job_for_a_machine_that_is_off_to_the_rules() {
  estimate_config on 'del(.hosted) | .hosted = {mac: {runs_on: "macos-26", offers: ["macos"], usd_per_minute: 0.06}}'
  answer 240 null null null
  estimated
  assert_chosen laptop '["self-hosted","laptop-box"]' queue
  assert_eq "unused" "$(posted decisions .estimate.unused)" '"no machine is up, and no other source joins"'
}

test_estimate_sends_the_named_jobs() {
  estimate_config on
  machines 0 0
  answer 240 100 200 300
  estimated INPUT_JOB="build
   e2e tests  "
  assert_eq "jobs" "$(posted estimate .jobs)" '["build","e2e tests"]'
  assert_eq "reported jobs" "$(posted decisions .jobs)" '["build","e2e tests"]'
}

test_estimate_is_not_asked_when_nothing_offers_the_needs() {
  estimate_config on
  machines 0 0
  estimated INPUT_NEEDS=gpu
  assert_failed_with 'nothing offers "gpu"'
  assert_eq "calls" "$(grep -c "^$ESTIMATE_URL" "$STUB_DIR/calls")" 0
}

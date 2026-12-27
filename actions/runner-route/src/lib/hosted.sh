# shellcheck shell=bash
# GitHub-hosted runners: whether one may be used now.

# Succeeds when hosted runners have room, given the scope $1 (owner.sh), the config $2, the API
# URL $3, the auth header file $4 and the work directory $5. Without `fallback_quota` there is
# nothing to ask. For a public repository standard runners are free, so the quota does not matter.
hosted_has_room() {
  local scope="$1" config="$2" api="$3" header="$4" work="$5"
  jq -e 'has("fallback_quota")' <<<"$config" >/dev/null || return 0
  hosted_is_free "$scope" "$api" "$header" "$work" && return 0
  quota_has_room "$scope" "$(jq -c .fallback_quota <<<"$config")" "$header" "$work"
}

# Succeeds when the workflow's repository is public, given the scope $1, the API URL $2, the auth
# header file $3 and the work directory $4. GitHub is asked once.
hosted_is_free() {
  local repo code rc=0
  repo="$(jq -r .repo <<<"$1")"
  [ -n "$repo" ] || return 1
  if [ ! -f "$4/free" ]; then
    printf 'no\n' >"$4/free"
    code="$(api_get "$3" "$2/repos/$repo" "$4/repo.json" 2>/dev/null)" || rc=$?
    if [ "$rc:$code" = "0:200" ] && jq -e '.private == false' "$4/repo.json" >/dev/null 2>&1; then
      log_info "  hosted runners are free for the public repository $repo"
      printf 'yes\n' >"$4/free"
    fi
  fi
  [ "$(cat "$4/free")" = yes ]
}

// Command fakehistory fills the database at the given path with a busy month,
// for the memory check: 50,000 jobs in 15 repos, 12,500 decisions, and two machines whose state
// changed every minute. The machines are those of examples/switchyard.yaml.
package main

import (
	"context"
	"database/sql"
	"log"
	"os"

	"github.com/telperiontech/telperion/apps/switchyard/internal/store"
)

var fill = []string{
	`WITH RECURSIVE n(i) AS (SELECT 0 UNION ALL SELECT i + 1 FROM n WHERE i < 30 * 1440 - 1)
	INSERT INTO machine_states (machine, since, until, online, power, busy, capacity)
	SELECT machine, unixepoch() - (i + 1) * 60, unixepoch() - i * 60, 1, 'ac', i % 9, 8
	FROM n, (SELECT 'laptop' AS machine UNION ALL SELECT 'desktop')`,

	`WITH RECURSIVE n(i) AS (SELECT 0 UNION ALL SELECT i + 1 FROM n WHERE i < 49999)
	INSERT INTO jobs (id, run_id, attempt, repo_id, workflow, name, branch, labels, runner, runner_group, status, conclusion, created, started, completed)
	SELECT 1000000000 + i, 1000000000 + i, 1, 1 + i % 15, 'CI', 'build', 'main',
		iif(i % 3 = 0, '["self-hosted","laptop-box"]', iif(i % 3 = 1, '["self-hosted","desktop-box"]', '["ubuntu-latest"]')),
		'runner-' || i, iif(i % 3 = 2, 'GitHub Actions', 'Default'), 'completed', iif(i % 10 = 0, 'failure', 'success'),
		unixepoch() - i * 50 - 700 - i % 300, unixepoch() - i * 50 - 600, unixepoch() - i * 50
	FROM n`,

	// Every fourth job was routed, with an estimate for each of three candidates.
	`WITH RECURSIVE n(i) AS (SELECT 0 UNION ALL SELECT i + 4 FROM n WHERE i < 49996)
	INSERT INTO decisions (at, run_id, decision, estimate)
	SELECT unixepoch() - i * 50 - 1000, 1000000000 + i,
		json_object('repo', 'acme/repo-' || (1 + i % 15), 'run_id', 1000000000 + i, 'run_attempt', 1, 'workflow', 'CI', 'route_job', 'route', 'profile', 'default',
			'needs', json('["linux"]'), 'target', 'laptop', 'group', '', 'runner', json('["self-hosted","laptop-box"]'), 'decision', 'idle', 'reason', 'has room',
			'estimate', json_object('mode', 'shadow', 'id', 'e-' || i, 'rules', 'laptop', 'choice', iif(i % 3 = 0, 'desktop', 'laptop'), 'source', 'own')),
		json_object('id', 'e-' || i, 'time', unixepoch() - i * 50 - 1000, 'normal_seconds', 600, 'jobs', json('["build"]'),
			'candidates', json('[{"name":"laptop","place":"laptop","free":true,"wait_seconds":10,"normal_seconds":600,"slowdown":1.2,"estimate_seconds":730,"basis":"history"},'
				|| '{"name":"desktop","place":"desktop","free":true,"wait_seconds":10,"normal_seconds":600,"slowdown":1.1,"estimate_seconds":670,"basis":"history"},'
				|| '{"name":"linux","place":"hosted","free":true,"wait_seconds":15,"normal_seconds":700,"slowdown":1,"estimate_seconds":715,"basis":"history"}]'))
	FROM n`,
}

func main() {
	path := os.Args[1]
	st, err := store.Open(context.Background(), path) // makes the tables
	if err != nil {
		log.Fatal(err)
	}
	st.Close()
	db, err := sql.Open("sqlite", path)
	if err != nil {
		log.Fatal(err)
	}
	for _, stmt := range fill {
		if _, err := db.Exec(stmt); err != nil {
			log.Fatal(err)
		}
	}
	if err := db.Close(); err != nil {
		log.Fatal(err)
	}
}

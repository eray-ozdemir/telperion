package store

import (
	"context"
	"time"

	"github.com/telperiontech/telperion/apps/switchyard/internal/jobs"
	"github.com/telperiontech/telperion/apps/switchyard/internal/machines"
)

// EachRan calls do for every job that a runner took and that ended at from or
// later, the first ended first, one at a time. do must not use the store, whose
// only connection is taken meanwhile, and must not change the job's labels.
func (s *Store) EachRan(ctx context.Context, from time.Time, do func(jobs.Job)) error {
	repos, err := s.Repos(ctx)
	if err != nil {
		return err
	}
	names := map[int64]string{}
	for _, r := range repos {
		names[r.ID] = r.Name
	}
	rows, err := s.db.QueryContext(ctx, `SELECT run_id, repo_id, workflow, name, labels, runner, runner_group, conclusion, created, started, completed
		FROM jobs WHERE status = 'completed' AND completed >= ? AND started > 0 ORDER BY completed, id`, unix(from))
	if err != nil {
		return err
	}
	defer rows.Close()
	parsed := map[string][]string{} // few distinct ones
	for rows.Next() {
		j := jobs.Job{Status: jobs.Completed}
		var labels string
		var created, started, completed int64
		if err := rows.Scan(&j.RunID, &j.RepoID, &j.Workflow, &j.Name, &labels, &j.Runner, &j.Group, &j.Conclusion, &created, &started, &completed); err != nil {
			return err
		}
		if _, known := parsed[labels]; !known {
			if parsed[labels], err = parseLabels(labels); err != nil {
				return err
			}
		}
		j.Repo, j.Labels = names[j.RepoID], parsed[labels]
		j.Created, j.Started, j.Completed = fromUnix(created), fromUnix(started), fromUnix(completed)
		do(j)
	}
	return rows.Err()
}

// LoadAt is a machine's load in the minute before At.
type LoadAt struct {
	At   time.Time
	Load machines.Load
}

// EachLoad calls do for every machine's loads from then on, the oldest of a
// machine first. do must not use the store.
func (s *Store) EachLoad(ctx context.Context, from time.Time, do func(machine string, l LoadAt)) error {
	rows, err := s.db.QueryContext(ctx, "SELECT machine, at, cpu, memory_used, memory_total FROM machine_loads WHERE at >= ? ORDER BY machine, at", unix(from))
	if err != nil {
		return err
	}
	defer rows.Close()
	for rows.Next() {
		var machine string
		var l LoadAt
		var at int64
		if err := rows.Scan(&machine, &at, &l.Load.CPU, &l.Load.Memory.Used, &l.Load.Memory.Total); err != nil {
			return err
		}
		l.At = fromUnix(at)
		do(machine, l)
	}
	return rows.Err()
}

package store

import (
	"context"
	"database/sql"
	"encoding/json"
	"time"

	"github.com/telperiontech/telperion/apps/switchyard/internal/decisions"
	"github.com/telperiontech/telperion/apps/switchyard/internal/jobs"
)

// Decided is a decision as it is kept.
type Decided struct {
	decisions.Decision
	At time.Time
	// Answer is the estimate it was given (estimate.Answer); nil without one.
	Answer json.RawMessage
}

// SaveDecision keeps one decision.
func (s *Store) SaveDecision(ctx context.Context, d Decided) error {
	b, err := json.Marshal(d.Decision)
	if err != nil {
		return err
	}
	_, err = s.db.ExecContext(ctx, "INSERT INTO decisions (at, run_id, decision, estimate) VALUES (?, ?, ?, ?)", unix(d.At), d.RunID, string(b), string(d.Answer))
	return err
}

// EachDecision calls do for every decision from then on, the oldest first. do must
// not use the store, whose only connection is taken meanwhile.
func (s *Store) EachDecision(ctx context.Context, from time.Time, do func(Decided)) error {
	rows, err := s.db.QueryContext(ctx, "SELECT at, decision, estimate FROM decisions WHERE at >= ? ORDER BY at, id", unix(from))
	if err != nil {
		return err
	}
	defer rows.Close()
	for rows.Next() {
		var d Decided
		var at int64
		var decision, answer string
		if err := rows.Scan(&at, &decision, &answer); err != nil {
			return err
		}
		if err := json.Unmarshal([]byte(decision), &d.Decision); err != nil {
			return err
		}
		if d.At = fromUnix(at); answer != "" {
			d.Answer = json.RawMessage(answer)
		}
		do(d)
	}
	return rows.Err()
}

// DecidedJobs are the jobs, also unfinished ones, of the runs for which something was
// decided from then on.
func (s *Store) DecidedJobs(ctx context.Context, from time.Time) ([]jobs.Job, error) {
	return query(ctx, s.db, func(rows *sql.Rows) (j jobs.Job, err error) {
		var labels string
		var created, started, completed int64
		if err := rows.Scan(&j.RunID, &j.Name, &labels, &j.Status, &j.Conclusion, &created, &started, &completed, &j.URL); err != nil {
			return j, err
		}
		j.Created, j.Started, j.Completed = fromUnix(created), fromUnix(started), fromUnix(completed)
		j.Labels, err = parseLabels(labels)
		return j, err
	}, `SELECT run_id, name, labels, status, conclusion, created, started, completed, url
		FROM jobs WHERE run_id IN (SELECT run_id FROM decisions WHERE at >= ?) ORDER BY created, id`, unix(from))
}

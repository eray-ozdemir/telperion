package api

import (
	"net/http"
	"strconv"
	"time"

	"github.com/telperiontech/telperion/apps/switchyard/internal/routing"
)

// routingDays is the period of the page's numbers and its list.
const routingDays = 7

// routingPage is one page of the decisions with the numbers of all, in the shape
// @telperion/ng-pack/pagination reads.
type routingPage struct {
	Days     int            `json:"days"`
	Summary  routing.Row    `json:"summary"`
	Places   []routing.Row  `json:"places"`
	Items    []routing.Item `json:"items"`
	Total    int            `json:"total"`
	Page     int            `json:"page"`
	PageSize int            `json:"pageSize"`
}

// routing is GET /api/routing?page&pageSize&differ: what runner-route decided in the last
// days, the last one first, and how the estimates did. differ=1 leaves only those in
// which the rules and the estimates chose differently.
func (o AdminOptions) routing(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	page, size := number(q.Get("page"), 1, maxPage), number(q.Get("pageSize"), defaultPageSize, maxPageSize)
	report, err := routing.Read(r.Context(), o.History, time.Now().AddDate(0, 0, -routingDays))
	if err != nil {
		o.failed(w, "decisions not read", err)
		return
	}
	items := report.Items
	if q.Get("differ") == "1" {
		items = []routing.Item{}
		for _, i := range report.Items {
			if i.Other != nil {
				items = append(items, i)
			}
		}
	}
	from := min(len(items), (page-1)*size)
	writeJSON(w, http.StatusOK, routingPage{
		Days: routingDays, Summary: report.Total, Places: report.Places,
		Items: items[from:min(len(items), from+size)], Total: len(items), Page: page, PageSize: size,
	})
}

// number reads a positive number of a query, at most most.
func number(value string, fallback, most int) int {
	n, err := strconv.Atoi(value)
	if err != nil || n < 1 {
		return fallback
	}
	return min(n, most)
}

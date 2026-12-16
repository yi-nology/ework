package main

import (
	"context"
	"crypto/tls"
	"encoding/json"
	"flag"
	"fmt"
	"io"
	"log"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"
)

type pipelineListResp struct {
	Data struct {
		List []struct {
			PipelineKey string `json:"pipeline_key"`
		} `json:"list"`
	} `json:"data"`
}

type releaseResp struct {
	Data struct {
		Configs []struct {
			Alias   string          `json:"alias"`
			Name    string          `json:"name"`
			Type    string          `json:"type"`
			Content json.RawMessage `json:"content"`
		} `json:"configs"`
	} `json:"data"`
}

type target struct {
	Alias string
	URL   string
}

type probeResult struct {
	OK        bool   `json:"ok"`
	Status    int    `json:"status,omitempty"`
	MS        int64  `json:"ms"`
	Error     string `json:"error,omitempty"`
	CheckedAt string `json:"checked_at"`
}

type statusOutput struct {
	CheckedAt string                 `json:"checked_at"`
	Total     int                    `json:"total"`
	Results   map[string]probeResult `json:"results"`
}

func fetchJSON(ctx context.Context, client *http.Client, rawURL string, headers map[string]string, out any) error {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, rawURL, nil)
	if err != nil {
		return err
	}
	for k, v := range headers {
		req.Header.Set(k, v)
	}
	resp, err := client.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return fmt.Errorf("http %d", resp.StatusCode)
	}
	return json.NewDecoder(io.LimitReader(resp.Body, 4<<20)).Decode(out)
}

func extractContentURL(raw json.RawMessage) string {
	trimmed := strings.TrimSpace(string(raw))
	if trimmed == "" {
		return ""
	}
	var obj map[string]any
	if err := json.Unmarshal(raw, &obj); err == nil {
		if u, ok := obj["url"].(string); ok {
			return strings.TrimSpace(u)
		}
		return ""
	}
	var str string
	if err := json.Unmarshal(raw, &str); err == nil {
		if err := json.Unmarshal([]byte(str), &obj); err == nil {
			if u, ok := obj["url"].(string); ok {
				return strings.TrimSpace(u)
			}
		}
	}
	return ""
}

func collectTargets(ctx context.Context, client *http.Client, rbBase, env string) ([]target, error) {
	base := strings.TrimRight(rbBase, "/")
	var pl pipelineListResp
	if err := fetchJSON(ctx, client, base+"/api/v1/pipeline/list?environment_key="+url.QueryEscape(env), nil, &pl); err != nil {
		return nil, fmt.Errorf("pipeline list: %w", err)
	}
	seen := map[string]bool{}
	var targets []target
	for _, p := range pl.Data.List {
		if strings.TrimSpace(p.PipelineKey) == "" {
			continue
		}
		var rel releaseResp
		headers := map[string]string{"x-environment": env, "x-pipeline": p.PipelineKey}
		if err := fetchJSON(ctx, client, base+"/api/v1/runtime/release", headers, &rel); err != nil {
			log.Printf("release %s/%s: %v", env, p.PipelineKey, err)
			continue
		}
		for _, c := range rel.Data.Configs {
			if strings.ToLower(strings.TrimSpace(c.Type)) != "web_link" || c.Alias == "" {
				continue
			}
			u := extractContentURL(c.Content)
			if u == "" || seen[c.Alias] {
				continue
			}
			if _, err := url.ParseRequestURI(u); err != nil {
				continue
			}
			seen[c.Alias] = true
			targets = append(targets, target{Alias: c.Alias, URL: u})
		}
	}
	return targets, nil
}

func probe(ctx context.Context, client *http.Client, t target, timeout time.Duration) probeResult {
	start := time.Now()
	pctx, cancel := context.WithTimeout(ctx, timeout)
	defer cancel()
	req, err := http.NewRequestWithContext(pctx, http.MethodGet, t.URL, nil)
	if err != nil {
		return probeResult{OK: false, MS: time.Since(start).Milliseconds(), Error: err.Error(), CheckedAt: time.Now().UTC().Format(time.RFC3339)}
	}
	req.Header.Set("User-Agent", "ework-linkchecker/1.0")
	resp, err := client.Do(req)
	ms := time.Since(start).Milliseconds()
	if err != nil {
		msg := err.Error()
		if len(msg) > 180 {
			msg = msg[:180]
		}
		return probeResult{OK: false, MS: ms, Error: msg, CheckedAt: time.Now().UTC().Format(time.RFC3339)}
	}
	_, _ = io.CopyN(io.Discard, resp.Body, 1024)
	resp.Body.Close()
	// 只要服务有响应且不是 5xx，就认为站点可达（401/403/302 属于正常在线）。
	ok := resp.StatusCode < 500
	return probeResult{OK: ok, Status: resp.StatusCode, MS: ms, CheckedAt: time.Now().UTC().Format(time.RFC3339)}
}

func writeStatus(path string, results map[string]probeResult) error {
	out := statusOutput{
		CheckedAt: time.Now().UTC().Format(time.RFC3339),
		Total:     len(results),
		Results:   results,
	}
	if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
		return err
	}
	data, err := json.Marshal(out)
	if err != nil {
		return err
	}
	tmp := path + ".tmp"
	if err := os.WriteFile(tmp, data, 0o644); err != nil {
		return err
	}
	return os.Rename(tmp, path)
}

func runOnce(ctx context.Context, probeClient *http.Client, apiClient *http.Client, rbBase, env, outPath string, timeout time.Duration, workers int) {
	targets, err := collectTargets(ctx, apiClient, rbBase, env)
	if err != nil {
		log.Printf("collect targets: %v", err)
		return
	}
	results := make(map[string]probeResult, len(targets))
	var mu sync.Mutex
	var wg sync.WaitGroup
	jobs := make(chan target)
	if workers < 1 {
		workers = 1
	}
	for i := 0; i < workers; i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			for t := range jobs {
				r := probe(ctx, probeClient, t, timeout)
				mu.Lock()
				results[t.Alias] = r
				mu.Unlock()
			}
		}()
	}
	for _, t := range targets {
		jobs <- t
	}
	close(jobs)
	wg.Wait()
	okCount := 0
	for _, r := range results {
		if r.OK {
			okCount++
		}
	}
	if err := writeStatus(outPath, results); err != nil {
		log.Printf("write status: %v", err)
		return
	}
	log.Printf("checked %d sites: %d online, %d abnormal", len(results), okCount, len(results)-okCount)
}

func main() {
	rbBase := flag.String("rb-base", "http://rainbow-bridge.rainbow-bridge.svc.cluster.local/rainbow-bridge", "Rainbow Bridge base URL")
	env := flag.String("env", "navi", "Rainbow Bridge environment")
	outPath := flag.String("out", "/health/status.json", "status JSON output path")
	interval := flag.Duration("interval", 60*time.Second, "probe interval")
	timeout := flag.Duration("timeout", 5*time.Second, "per-site probe timeout")
	workers := flag.Int("workers", 8, "concurrent probes")
	flag.Parse()

	probeClient := &http.Client{
		Timeout: *timeout,
		Transport: &http.Transport{
			TLSClientConfig:   &tls.Config{InsecureSkipVerify: true},
			DisableKeepAlives: true,
		},
	}
	apiClient := &http.Client{Timeout: 10 * time.Second}
	ctx := context.Background()
	if err := os.MkdirAll(filepath.Dir(*outPath), 0o755); err != nil {
		log.Fatalf("mkdir: %v", err)
	}
	for {
		runOnce(ctx, probeClient, apiClient, *rbBase, *env, *outPath, *timeout, *workers)
		select {
		case <-time.After(*interval):
		case <-ctx.Done():
			return
		}
	}
}

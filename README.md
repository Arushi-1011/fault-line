# Faultline

A browser-based lab for distributed systems resilience. Push traffic through a small architecture, inject faults, and see how each design decision affects availability, latency and cost.

**Live demo:** _add your Vercel URL here_

Built with vanilla JavaScript, HTML, CSS and Canvas. No framework, backend, API keys or build step.

## Features

- **Scenarios:** steady traffic, flash sale, database outage, cache collapse and degraded region
- **Resilience patterns:** caching, autoscaling, circuit breaker and rate limiting
- **Live view:** request trace with fault markers, service map, key metrics, diagnosis and event log
- **Cheapest design finder:** searches 160 setups for the lowest-cost one that reaches 99.9% availability with no leftover queue
- **Benchmark:** compares your design with two unprotected replicas over 60 simulated seconds
- **Sharing and export:** copy a link to your configuration or download telemetry as CSV
- Light and dark themes, with space to pause or resume

## How the model works

Each tick is one simulated second.

| Component | Behaviour |
|---|---|
| App replica | Handles 215 req/s |
| Queue | Holds up to 900 requests; overflow fails |
| Cache | 78% hit rate when enabled and healthy |
| Database | Serves up to 420 queries/s |
| Autoscaler | Checks every third tick, up to 10 replicas |
| Rate limiter | Admits up to 245 req/s per replica |
| Degraded region | Halves available app capacity |

The simulation is deterministic, so the same configuration always gives the same benchmark result. The finder is a brute-force search (10 replica counts × 16 pattern combinations).

## Run locally

```bash
python3 -m http.server 8000
```

Open http://localhost:8000.

## Tests

Requires Node 18 or later.

```bash
node --test tests/engine.test.cjs
```

## Project structure

```
index.html    markup
styles.css    layout and themes
app.js        UI, chart and controls
engine.js     simulation and design search
tests/        engine tests
vercel.json   hosting headers
```

## Deploy

Import the repository into Vercel with the **Other** preset. No build command is needed.

## Limitations

This is a teaching model, not a capacity planner. Latency is an analytical estimate, the circuit breaker is simplified, costs are illustrative, and the finder only considers constant target traffic over 60 seconds.

## Author

[Arushi Srivastava](https://github.com/Arushi-1011)

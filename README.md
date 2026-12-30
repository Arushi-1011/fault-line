# Faultline — Distributed Systems Resilience Lab
An interactive, client-side systems engineering simulator by Arushi Srivastava. Built with vanilla JavaScript, HTML, CSS and Canvas. No API keys, database, cloud infrastructure or build step required.

## Deploy to Vercel
1. Unzip this archive. Create a new GitHub repository named `faultline` and upload the contents of the Faultline folder (include hidden files if any). The repository root must contain `index.html`, `app.js`, `engine.js`, `styles.css` and `vercel.json`.
2. Go to https://vercel.com/new and import your repository.
3. Select the **Other** framework preset. Keep the root directory set to the repository root. Enable the Build Command override and leave its value empty to skip building. Leave the install command unset. Set the output directory to `.` if Vercel asks for one.
4. Deploy, open the generated deployment URL, and try the scenarios. Share the verified URL.
Alternatively, Vercel CLI: from the folder run `npx vercel` and then `npx vercel --prod` after account authentication.

## Local preview
Open index.html in a browser, or run `python3 -m http.server 8000` from this folder and visit http://localhost:8000.

## Demo walkthrough (90 seconds)
- Start on Steady traffic and note the healthy metrics.
- Choose Flash sale. Observe queued requests, failed requests and slower estimated P95.
- Enable Horizontal autoscaling. Wait until additional replicas become available.
- Inject Database outage, then toggle Circuit breaker to see the modeled fail-fast effect.
- Restore the outage. Run Architecture comparison; the same workload is applied to a two-replica unprotected baseline and your architecture for 60 simulated ticks.
- Export rolling telemetry as CSV.
- Use "Find it" to search for the cheapest design meeting 99.9% availability, and "Copy link" to share a configuration.

## Engineering details
- Deterministic discrete-time engine with configurable request arrival rate, app capacity, finite queue, cache hit fraction, database capacity, faults and rate limiting.
- All incoming requests are accounted for as successful, failed/rejected, or queued.
- Autoscaler evaluates every third tick up to ten replicas. The outage halves available app capacity.
- A circuit breaker models open, half-open, and closed states, avoiding a timeout penalty during database outages.
- UI tracks resolved-request availability, throughput, estimated P95, error rate, service state, and estimated running cost.
- Rule-based analyst identifies capacity and availability problems and suggests mitigations.
- Benchmark compares deterministic fresh 60-tick simulations with the same traffic and fault conditions.
- Telemetry is simulated; latency is an analytical approximation rather than measured percentiles, cost assumptions are illustrative, and the circuit breaker is intentionally simplified. No real cloud systems are provisioned; events reset on page reload.

## Tests
Run `node --test tests/engine.test.cjs` (Node 18+). No install required.

## Resume description
**Faultline | Distributed Systems Resilience Simulator** — Built a deterministic request-flow simulator modeling finite queues, cache hit rates, database saturation, circuit breakers, rate limiting and horizontal autoscaling; created real-time topology and telemetry visualization, architecture benchmarks and CSV export. Tested request conservation and recovery behavior with automated Node tests.

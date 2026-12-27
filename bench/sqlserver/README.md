# SQL Server reference benchmark

Runs every query the app teaches, plus probes, on a real SQL Server 2022 and compares the answers with the practice engine.

| File | What it is |
|---|---|
| `build_corpus.py` | writes `corpus.json`: questions, lessons, pictures, probes (an id stays with its query) |
| `collect_pictures.py` | writes `pictures.json`, the queries of the lesson pictures and their small tables (needs the built app) |
| `run_engine.js` | runs the corpus on `site/engine.js` |
| `run_sqlserver.py` | runs it on SQL Server (in the workflow) and writes `results/sqlserver.json` |
| `compare.py` | writes `REPORT.md` |

## Run the workflow
The workflow (`.github/workflows/sqlserver-bench.yml`) runs on a push to `claude/sqlserver-bench` (or `claude/engine-fixes`), and commits the results to that branch. From the branch with the changes:

    git push origin HEAD:claude/sqlserver-bench        # add --force if that branch holds an older run you no longer need
    gh run watch                                       # or the Actions tab, "sqlserver-bench"
    git pull origin claude/sqlserver-bench             # brings back bench/sqlserver/results/

Then, locally:

    node bench/sqlserver/run_engine.js
    python3 bench/sqlserver/compare.py
    node test/engine_tsql.js                           # the waiting rows are now compared

Until then `test/engine_tsql.js` reports how many queries wait for results (`--waiting` lists them). `REPORT.md` describes the last run, not the current corpus.

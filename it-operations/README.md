# Clarence Jackson · IT Systems

A portfolio of practical IT operations tools. The flagship Service Desk brings ticket management, directory lookup, remote connection preparation, knowledge articles, and activity records into one workspace.

## Project index

| Project | Focus | Entry point |
| --- | --- | --- |
| Service Desk | Ticketing, identity lookup, approved RDP files, knowledge | [Workspace](desk.html) |
| Asset Ledger | Device inventory, lifecycle tracking, CSV export | [Register](project.html?id=assets) |
| Log Lens | Severity filtering and recurring log messages | [Analyzer](project.html?id=logs) |
| Access Review | Entitlement decisions and review evidence | [Review queue](project.html?id=access) |
| Operations Lab | Isolated service desk walkthrough | [Lab guide](project.html?id=lab) |

## Project guides

- [Service desk runbook](docs/runbook.md)
- [Windows integrations](docs/integrations.md)
- [Operations Lab](docs/lab.md)
- [Asset Ledger](docs/asset-ledger.md)
- [Log Lens](docs/log-lens.md)
- [Access Review](docs/access-review.md)
- [Architecture](docs/architecture.md)

## Run locally

Requirements are Python 3.11 or newer and a modern browser. No third-party Python packages are required.

~~~powershell
python server.py
~~~

Open the address printed in the terminal. In Service Desk, select **Workspace settings**, enter the printed workspace token, and connect. The token is held in page memory and must be entered again after a reload. The server stores tickets, notes, articles, and activity in `data/desk.sqlite3`.

The portfolio also works on GitHub Pages or any static host. The default Service Desk uses sample data stored in the current browser. The three supporting tools also keep their sample changes in browser storage. Static hosting cannot run the Python API, connect to Active Directory, or generate real RDP files.

## Service desk workflow

1. Create a ticket with a requester, category, priority, and description.
2. Open the ticket to assign an owner, change its status, and add notes.
3. Search the directory for a sample identity or configure the read-only Windows adapter.
4. Prepare an approved remote connection and record the reason. A configured server generates an RDP file for the selected inventory entry.
5. Add procedures to Knowledge and review changes in Activity.

Resolved tickets can be reopened before moving back to In progress. The browser demo records a simulated remote session and never opens a host.

## Configure Windows integrations

See [the integration guide](docs/integrations.md) for Active Directory and approved RDP inventory setup. Directory lookup requires Windows, the ActiveDirectory PowerShell module, network access to the domain, and an account with appropriate read permissions. The server uses its current OS identity. RDP connection files require the operating system’s Remote Desktop client and the user’s own authorized credentials.

## Operations Lab

With Docker Compose installed, run the isolated walkthrough from the repository root.

~~~powershell
docker compose -f lab/compose.yml up --build
~~~

Open http://127.0.0.1:8080/desk.html and connect with the lab token in the compose file. Check http://127.0.0.1:8081/health for the sample endpoint. Follow the [lab runbook](docs/lab.md).

~~~powershell
docker compose -f lab/compose.yml down
~~~

## Verification

~~~powershell
python -m unittest discover -s tests -v
node --check desk.js
node --check project.js
~~~

## Architecture and boundaries

The static interface uses HTML, CSS, and JavaScript. The optional Python HTTP service persists records in SQLite and exposes a token-protected API. Directory queries use a fixed PowerShell script. RDP files are generated from an administrator-supplied inventory and contain no credentials.

This is a single-operator, loopback-oriented portfolio implementation. A shared production deployment needs enterprise authentication, authorization, TLS, centralized audit retention, backups, monitoring, and a security review. See [architecture](docs/architecture.md) and [operations runbook](docs/runbook.md).

## Repository layout

~~~text
index.html, styles.css       Portfolio and visual system
desk.html, desk.js           Service desk workspace
project.html, project.js     Supporting project workspaces
data.js, icons.js            Shared browser utilities
server.py                    Local API and SQLite persistence
scripts/                     Windows directory adapter
config/                      Example approved inventory
lab/                         Isolated Compose environment
docs/                        Architecture and operating guides
tests/                       API and persistence tests
~~~

# Operations Lab

## Topology

The Compose environment runs a local Service Desk and a sample endpoint on an internal Docker network. The desk uses a seeded directory fixture. Host ports are bound to loopback.

| Service | Address | Purpose |
| --- | --- | --- |
| Desk | http://127.0.0.1:8080/desk.html | Ticket and identity workflows |
| Endpoint | http://127.0.0.1:8081/health | Sample device health response |

## Walkthrough

1. Run `docker compose -f lab/compose.yml up --build`.
2. Open the endpoint health address and confirm the response reports healthy.
3. Open the desk address. In Workspace settings, connect with `operations-lab-local-token`.
4. Search for Jordan in Directory and inspect the sample account.
5. Create a ticket for a workstation issue. Assign an owner, add a note, and resolve it.
6. Review Activity. Prepare a simulated remote session and inspect the new record.
7. Stop the environment with `docker compose -f lab/compose.yml down`.

The named volume retains desk records across restarts. To start with a fresh dataset, use a different Compose project name with `-p`, or deliberately remove the lab volume after preserving any records you need.

## Scope

The endpoint is a health-check simulator. The lab does not include a Windows domain controller or an RDP server. Use the separate Windows integration guide for an authorized domain environment. The public lab token is for this loopback exercise only.

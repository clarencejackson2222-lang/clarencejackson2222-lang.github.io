# Architecture

## Components

~~~text
Browser
  ├─ Static demo → browser storage
  └─ Local workspace token → Python HTTP API
                              ├─ SQLite tickets, notes, articles, audit
                              ├─ Read-only PowerShell → Active Directory
                              └─ Approved inventory → RDP file
~~~

The browser starts in demo mode. Connecting in Workspace settings selects the local API for that page session. The token is sent in an Authorization header and is never written to browser storage. The server binds to loopback by default.

## Data model

| Record | Fields |
| --- | --- |
| Ticket | ID, title, requester, category, priority, status, assignee, description, created |
| Comment | ID, ticket ID, body, created |
| Article | ID, title, body, created |
| Audit | ID, event, detail, created |

SQLite foreign keys are enabled per connection. Mutations and their audit records use the same transaction. Ticket status transitions are validated by the API. Audit entries identify the action and record, but this single-operator implementation has no per-user identity.

## API

All API routes require `Authorization: Bearer <workspace-token>`. Mutation requests require JSON.

| Method | Route | Purpose |
| --- | --- | --- |
| GET | /api/state | Workspace records and integration status |
| GET | /api/directory?q=Jordan | Read-only identity search |
| POST | /api/tickets | Create an open ticket |
| PATCH | /api/tickets/{id} | Update status, priority, or assignee |
| POST | /api/tickets/{id}/comments | Add a note |
| POST | /api/articles | Publish a knowledge article |
| POST | /api/remote | Generate an approved RDP file |

## Security boundaries

The token protects the local API from unauthenticated requests. The server does not implement separate user roles or an enterprise identity provider. Inventory is read from a trusted local file. Directory searches accept a restricted character set and run a fixed script without a shell. Remote files request credentials at connection time and disable clipboard and drive redirection.

Treat sample records as fictional. Do not use the browser demo for sensitive data. A production implementation requires per-user access control, encrypted transport, credential management, tamper-resistant audit collection, rate limiting, monitoring, and independent review. Keep the default loopback binding for local use.

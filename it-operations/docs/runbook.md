# Service desk runbook

## Start and connect

Run `python server.py` from the repository root. Open the printed local address, select Workspace settings, and enter the workspace token. The server creates the SQLite database on first start.

## Handle a request

1. Create a ticket and record the requester, symptoms, category, and priority.
2. Assign an owner and change the status to In progress.
3. Record troubleshooting steps in Notes.
4. Resolve the ticket when the outcome is verified. Reopen it if further work is required.
5. Review Activity for the recorded changes.

## Prepare remote access

Confirm the requester and device authorization through your organization’s process. Select an approved inventory entry, record the reason, and download the connection file. Use the approved client and your own credentials. The activity record covers file generation only.

## Back up and restore

Stop the server before copying `data/desk.sqlite3` to an access-controlled backup location. To restore, stop the server and replace the database with the intended backup. Keep the current database separately until the restored data has been verified.

## Troubleshoot

| Symptom | Check |
| --- | --- |
| Connection rejected | Open the page from the running server and enter the current token |
| Port already in use | Start with `python server.py --port 8090` |
| Directory lookup fails | Verify Windows, RSAT, domain connectivity, and read permissions |
| RDP download unavailable | Configure the approved inventory and reconnect |
| Records appear missing | Confirm whether the workspace is connected or in browser demo mode |

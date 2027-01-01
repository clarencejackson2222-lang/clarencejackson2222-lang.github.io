# Windows integrations

## Active Directory

1. Use a Windows machine with the RSAT Active Directory PowerShell module installed and connectivity to the intended domain.
2. Verify the current Windows account can read the intended directory attributes.
3. Start the server with directory lookup enabled.

~~~powershell
$env:DESK_AD_ENABLED = "1"
python server.py
~~~

Connect in Workspace settings and search Directory by name, account, or department. The adapter returns up to 20 matching users and their enabled state. It performs no directory writes. The query permits letters, numbers, spaces, dots, underscores, and hyphens.

If lookup fails, check RSAT installation, domain connectivity, and the current account’s directory permissions. The script is `scripts/search-directory.ps1`. Follow your organization’s PowerShell execution policy.

## Approved remote devices

Create a local JSON inventory using `config/assets.example.json` as a template. Replace the example hosts with devices your organization has approved for remote access.

~~~json
[
  {"id": "WS-001", "name": "Support workstation", "host": "support-ws01.example.com"}
]
~~~

Point the server at the trusted inventory file.

~~~powershell
$env:DESK_ASSETS_FILE = "C:\IT\approved-assets.json"
python server.py
~~~

In Remote access, select the device, enter the reason, and confirm authorization. The browser downloads an RDP file. Open it with the approved Remote Desktop client and authenticate using your own credentials. The file requires server authentication and disables drive and clipboard redirection. The audit log records file generation, which does not confirm a successful session.

Use hostnames that resolve in the intended environment. Protect the inventory file with local filesystem permissions. Without a configured inventory, the workspace records a simulated session.

## Workspace token

The server generates a token at startup. For a stable local token, set `DESK_TOKEN` to a randomly generated value of at least 16 characters before starting the server. Keep it out of source control and shared logs. The lab token is public and intended only for the isolated sample environment.

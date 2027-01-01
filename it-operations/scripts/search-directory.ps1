param([Parameter(Mandatory=$true)][string]$Query)
$ErrorActionPreference = 'Stop'
if ($Query -notmatch '^[A-Za-z0-9 ._-]{2,60}$') { throw 'Invalid query' }
Import-Module ActiveDirectory -ErrorAction Stop
# The accepted character set excludes LDAP filter metacharacters.
$filter = "(|(sAMAccountName=*$Query*)(displayName=*$Query*)(department=*$Query*))"
$users = @(Get-ADUser -LDAPFilter $filter -Properties Department,DisplayName,Enabled -ResultSetSize 20 |
    ForEach-Object {
        @{ name = $(if ($_.DisplayName) { $_.DisplayName } else { $_.Name })
           account = $_.SamAccountName
           department = [string]$_.Department
           enabled = [bool]$_.Enabled }
    })
ConvertTo-Json -InputObject $users -Depth 4 -Compress

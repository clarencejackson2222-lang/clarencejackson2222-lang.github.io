# Log Lens

## Purpose

Inspect timestamped operational events and identify repeated messages.

## Walkthrough

1. Open [Log Lens](https://clarencejackson2222-lang.github.io/it-operations/project.html?id=logs).
2. Load the sample or paste plain-text events.
3. Select Analyze and filter by severity.
4. Review recurring events and unparsed lines.

## Input format

~~~text
2026-10-12T08:17:03Z ERROR Directory lookup timed out
2026-10-12T08:17:14Z ERROR Directory lookup timed out
~~~

The first token is treated as the timestamp, followed by INFO, WARN, ERROR, or DEBUG and a message. Other lines remain visible as unparsed events.

## Scope

Parsing runs in the browser. The tool does not collect logs or send them to a server. Remove sensitive values before using sample inputs.

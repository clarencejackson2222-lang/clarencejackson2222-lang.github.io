# Clarence Jackson · Portfolio website

[![IT Operations checks](https://github.com/clarencejackson2222-lang/clarencejackson2222-lang.github.io/actions/workflows/it-operations-checks.yml/badge.svg)](https://github.com/clarencejackson2222-lang/clarencejackson2222-lang.github.io/actions/workflows/it-operations-checks.yml)

A static portfolio site featuring personal project pages, interactive web studies, coding coursework, and the IT Systems portfolio.

## Visit

- [Home](https://clarencejackson2222-lang.github.io/)
- [Portfolio](https://clarencejackson2222-lang.github.io/portfolio.html)
- [IT Systems](https://clarencejackson2222-lang.github.io/it-operations/)

## Structure

| Path | Purpose |
| --- | --- |
| index.html | Home page |
| portfolio.html | Project and learning index |
| style.css | Shared site styling |
| model.js | Interactive canvas study |
| scroll-animation.js | Scroll effects |
| it-operations/ | Service Desk, Operations Lab and three IT tools |
| asd-projects/ | Web development exercises |
| fsd-projects/ | Full-stack development coursework |

## Run locally

Open index.html in a browser or serve the repository with Python.

~~~bash
python -m http.server 8000
~~~

Visit http://localhost:8000/. For the optional IT Service Desk API, run python server.py from the it-operations directory and follow its README.

## Documentation

- [Coursework index](docs/coursework-index.md)
- [IT project index](it-operations/README.md)
- [Service desk architecture](it-operations/docs/architecture.md)
- [Windows integrations](it-operations/docs/integrations.md)
- [Operations Lab runbook](it-operations/docs/lab.md)

The IT site uses sample browser data on GitHub Pages. Directory and RDP integrations require a configured local server. Coursework retains its original project instructions in each exercise directory.

FROM python:3.13-slim
WORKDIR /app
COPY index.html desk.html project.html styles.css workspace.css icons.js site.js desk.js data.js project.js server.py ./
COPY scripts/ ./scripts/
COPY lab/endpoint.py ./lab/endpoint.py
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
CMD ["python", "server.py"]

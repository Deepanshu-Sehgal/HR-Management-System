# HR code category examples

The leave register uses three fictional employees and a fresh in-memory SQLite database. It runs independently of the MERN app and never connects to its MongoDB database or email service.

## Where to find each example

| Category | Code | What to look for |
| --- | --- | --- |
| Testing | [Java Selenium and JUnit](testing/java/src/test/java/example/hr/LeaveSeleniumTest.java), [TestNG](testing/java/src/test/java/example/hr/LeaveApiTest.java) | Chrome filtering and data-driven API tests |
| Testing | [Pytest](testing/test_leave_api.py), [Jest](testing/dashboard.test.js), [Cypress](testing/register.cy.js), [Playwright](testing/register.spec.js) | API responses, totals and browser interaction |
| Testing | [leave_policy.py](leave_policy.py) | An ordinary module with both a function and its test, collected through [pytest.ini](pytest.ini) |
| DevOps | [Dockerfile](Dockerfile), [Kubernetes](devops/deployment.yaml), [Jenkinsfile](Jenkinsfile), [Terraform](devops/main.tf) | Container build, deployment, CI stages and infrastructure configuration |
| DevOps | [Python](devops/docker_deploy.py), [JavaScript](devops/kubernetes_deploy.js) | Docker and kubectl commands embedded in general-purpose code |
| Database | [database.py](database.py) | SQL stored in a variable, bound parameters, ORM inserts and a scalar lookup |
| Observability | [observability.py](observability.py) | Request logging, Prometheus counters and histograms, OpenTelemetry spans |
| Security | [security.py](security.py), [app.py](app.py) | Bearer authentication and Fernet encryption of sample leave reasons |
| Performance | [performance.py](performance.py) | Bounded LRU cache, elapsed time measurements and the Server-Timing header |

## Run the checks

Start in `category-examples/` with Python 3.13 or 3.14, Node.js 22.12+ or 24, and Chrome. Create and activate a virtual environment before installing the Python packages.

```sh
python -m pip install -r requirements-test.txt
npm ci
python -m pytest
npm test
npm run playwright
```

Playwright starts and stops its own server on port 8765. For the other browser tests, start the demo in one terminal and leave it running.

```sh
python -m uvicorn app:app --host 127.0.0.1 --port 8765
```

Visit [the register](http://127.0.0.1:8765/) and filter by status. All three requests total six days. The two approved requests total five days. The one pending request lasts one day.

In another terminal in the same directory, run Cypress and the Java suites. The Java tests require JDK 17 and Maven 3.9. Selenium Manager can download a compatible ChromeDriver on the first run.

```sh
npm run cypress
mvn -f testing/java/pom.xml test
```

## Inspect the API

- `GET /api/leaves?status=Approved` returns public sample rows and a lookup duration in the response headers. The cache is scoped to the read-only dataset.
- `GET /metrics` returns the Prometheus metrics. Match the `X-Trace-Id` response header to a request log. The process keeps the last 50 spans in memory.
- `GET /api/leaves/1/reason` is disabled unless you set `DEMO_REVIEW_TOKEN` before starting the service. Use a disposable random value and send it as a bearer token. The demo generates a new encryption key on startup. Use synthetic data only.

## Preview the deployment commands

Both scripts print commands by default. These previews do not need a running Docker engine or a Kubernetes cluster.

```sh
python devops/docker_deploy.py
node devops/kubernetes_deploy.js --context local-demo
```

- Adding `--apply` to the Python command builds `leave-demo:local` and runs it on loopback port 8765. Stop any existing demo server first. Use `docker stop leave-demo` to stop the container.
- The Kubernetes example assumes a disposable cluster, an existing `hr-demo` namespace and the local image loaded on its nodes. Use the intended kubeconfig context instead of `local-demo`. Adding `--apply` to the JavaScript command applies the manifest and waits for rollout.
- Terraform manages the same manifest. Use one deployment method per cluster. Run `terraform -chdir=devops init -backend=false` and `terraform -chdir=devops validate` to check the configuration. Planning requires an explicit `context` variable and a reachable cluster.
- The optional Jenkins pipeline runs Python and Jest tests and builds a local image on a Linux agent with Python, Node.js and Docker. Set the pipeline script path to `category-examples/Jenkinsfile` with the repository root as the workspace. It has no publish or deploy stage.

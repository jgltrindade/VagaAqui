# VagaAqui

[Português](README.md) · **English**

![VagaAqui: on-site job openings with map search](docs/images/capa.png)

A web platform for **on-site** jobs with **geographic search**: candidates enter an address, use their current location or click on the map, and see the openings within the chosen radius (1 to 50 km), nearest first. The interface is in Brazilian Portuguese.

### ▶ [Open the live demo](https://jgltrindade.github.io/VagaAqui/)

Sign in with one click as a candidate ("Candidata de exemplo") or a company ("Empresa de exemplo"). In the demo, the API is simulated in the browser with fictional data. The full system, with .NET and MySQL, runs locally or with Docker.

## At a glance

**Problem.** For on-site work, distance matters as much as salary, yet job searches usually filter only by city. Here, distance is the main criterion.

**Technical challenges**

- **Radius search:** the database filters by a bounding box using the latitude/longitude index, and the exact distance (Haversine) is computed only for the remaining jobs.
- **Geocoding within Nominatim's usage policy:** a queue limited to one request per second, with in-memory and database caching, always through the backend.
- **Permissions:** each company can only reach its own data, and a test fails if a new endpoint is left without authorization.
- **Password recovery:** requests go to a queue, so not even the response time reveals whether an e-mail has an account.
- **Serverless demo:** the same screens run on GitHub Pages with a simulated API, and a test ensures the data matches the backend's.

**Quality.** Unit tests, integration tests against a real MySQL and browser tests (Playwright), all run in CI along with ESLint, coverage and dependency audits.

## Features

- **Candidates:** map search with synchronized list and markers, traditional search with filters, professional profile with PDF résumé, applications with status tracking, saved jobs.
- **Companies:** profile and logo, locations confirmed on the map, full job lifecycle (draft, published, paused, closed), applicant review and hiring decisions, dashboard.

![Map search: job list, markers within a 10 km radius and the card of a location with two jobs](docs/images/mapa-resultados.png)

## Stack

| Layer | Technologies |
|---|---|
| Frontend | Angular 22 (standalone, zoneless, signals), Angular Material 22, SCSS, Leaflet + OpenStreetMap |
| Backend | .NET 10, ASP.NET Core Web API, Entity Framework Core 10, JWT, Swagger |
| Database | MySQL 8.4 |
| Tests | xUnit v3, Vitest, Playwright |
| Delivery | GitHub Actions, Docker Compose, Caddy |

The backend follows a layered architecture (Domain, Application, Infrastructure, API). See the diagram in the [Portuguese README](README.md#arquitetura).

## Running locally

Requirements: .NET SDK 10, Node.js 24.15+ and MySQL 8.4. After creating the database user and the secrets (see [Development](docs/DESENVOLVIMENTO.md), in Portuguese):

```powershell
cd backend
dotnet run --project src/VagaAqui.API -- --seed
dotnet run --project src/VagaAqui.API --launch-profile http
# in another terminal
cd frontend
npm install
npm start
```

To run only the demo, with no backend or database: `npm install` and `npx ng serve --configuration demo` in `frontend/`, then open <http://localhost:4200/VagaAqui/>.

## Use of AI

This project was developed with the support of Claude Code, and the commits made together record the co-authorship.

## License

MIT. See [`LICENSE`](LICENSE).

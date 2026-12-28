# Contributing to Linux-Monitor Dashboard

Thank you for your interest in contributing to **Linux-Monitor Dashboard** and the **Tools-Linux** ecosystem! Every bug report, documentation improvement, translation, or code contribution is welcome.

## Ways to Contribute

- **Report a bug**: Open an issue using the [Bug Report](https://github.com/Tools-Linux/Linux-Monitor-Dashboard/issues/new?template=bug_report.yml) template.
- **Suggest a feature**: Open an issue using the [Feature Request](https://github.com/Tools-Linux/Linux-Monitor-Dashboard/issues/new?template=feature_request.yml) template.
- **Improve documentation**: Fix typos, clarify steps, or keep `README.md` (English) and `README.fr.md` (French) in sync.
- **Submit a Pull Request**: Fix a bug or implement a new feature.

## Development Setup

**Tech stack**: React 18, TypeScript, Vite, Tailwind CSS

1. **Fork** the repository on GitHub and clone your fork locally:

```bash
git clone https://github.com/Tools-Linux/Linux-Monitor-Dashboard.git
cd Linux-Monitor-Dashboard
git checkout dev
npm install
npm run dev
```

2. **Create a feature branch** from `dev`:

```bash
git checkout -b feat/your-feature-name
```

3. **Run local checks** before committing:

```bash
npm run typecheck
npm run build
```

## Commit Conventions

We follow [Conventional Commits](https://www.conventionalcommits.org/):

- `feat(scope): short description` — New feature
- `fix(scope): short description` — Bug fix
- `docs(scope): short description` — Documentation updates
- `refactor(scope): short description` — Code refactoring without behavior change
- `chore(scope): short description` — Tooling, dependencies, CI

## Security Guidelines (Mandatory)

Because **Tools-Linux** tools run on production Linux servers (often with elevated privileges), every contribution must follow strict security practices:

- **No shell injection**: Never concatenate untrusted input into shell commands (use `ArgumentList` in C#, quoted variables and strict regex validation in Bash).
- **No SQL injection**: Always use parameterized queries.
- **No hardcoded secrets**: Never commit tokens, passwords, webhook URLs, or private keys.
- **Least privilege & safe defaults**: Keep data files restricted (`chmod 600` / `chmod 700`) and validate file paths against path traversal (`..`) and symlinks.
- **No telemetry**: Tools-Linux projects stay 100% self-hosted with zero external analytics.

## Pull Request Process

1. Target the **`dev`** branch.
2. Fill out the Pull Request template completely (description, testing notes, screenshots if UI changed).
3. Keep PRs focused and atomic — one feature or fix per PR.
4. Update `README.md` and `README.fr.md` if your change affects usage, options, or endpoints.

## Code of Conduct

By participating in this project, you agree to abide by our [Code of Conduct](CODE_OF_CONDUCT.md).

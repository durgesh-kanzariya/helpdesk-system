# QA Week 3 (16–20 November): API Testing and Automation Foundations Checklist

**Goal:** Test an API by hand and with Postman, write your first Playwright tests, and set up the shared automation framework.

---

## 1. Manual Testing

- [ ] **Requirement Analysis**
  - [ ] Reading the HelpDesk user stories and acceptance criteria
  - [ ] Listing questions and gaps for the project walkthrough
- [ ] **Risk-Based Testing**
  - [ ] Identifying product risks
  - [ ] Rating likelihood and impact
  - [ ] Deciding what to test first
- [ ] **API Testing Concepts**
  - [ ] What an API is
  - [ ] REST resources & HTTP methods
  - [ ] Status codes & headers
  - [ ] Token-based login & authentication
  - [ ] JSON request and response bodies
  - [ ] Idempotency
- [ ] **Manual API Testing**
  - [ ] Happy paths
  - [ ] Missing and invalid fields validation
  - [ ] Role-based access control (wrong role / authorization)
  - [ ] Not-found (404) and conflict (409) cases
- [ ] **Test Estimation**
  - [ ] Breaking testing into tasks
  - [ ] Three-point estimates (Optimistic, Most Likely, Pessimistic / PERT)

---

## 2. Automation

### Postman & Newman
- [x] **Postman Fundamentals & Setup**
  - [x] Creating requests, collections, and organized folders
  - [x] Environments and variable scopes (global, collection, environment)
  - [x] Pre-request scripts
  - [x] Writing tests with `pm.expect` assertions
  - [x] Chaining requests by saving and passing the login token dynamically
  - [x] Data-driven runs with CSV or JSON files in Collection Runner
- [x] **Newman CLI**
  - [x] Running Postman collections from the command line
  - [x] Generating HTML execution reports (e.g., via `newman-reporter-htmlextra`)

### Playwright
- [x] **Playwright Set-up**
  - [x] Installation and TypeScript setup
  - [x] Project directory structure
  - [x] `playwright.config.ts` configuration (`baseURL`, projects/browsers, retries, workers, reporter, trace, screenshot, video settings)
- [x] **Running Tests**
  - [x] Command line execution (`--headed`, `--ui`, `--debug`, `--grep`, `--project`)
  - [ ] Playwright UI mode exploration
  - [ ] Using `codegen` to record first drafts
- [ ] **Locators**
  - [ ] Locator priority order (`getByRole`, `getByLabel`, `getByTestId`)
  - [ ] Understanding why fragile CSS and XPath selectors break
  - [ ] Implementing the shared `data-testid` convention
- [ ] **Assertions and Waiting**
  - [ ] Web-first assertions (`toBeVisible`, `toHaveText`, `toHaveURL`, etc.)
  - [ ] Built-in auto-waiting mechanisms
  - [ ] Avoiding fixed sleeps (`waitForTimeout`)
- [x] **Test Structure & Isolation**
  - [x] Structuring with `test` and `test.describe`
  - [x] Hooks (`beforeAll`, `beforeEach`, `afterEach`, `afterAll`)
  - [x] Built-in fixtures (`page`, `context`, `request`)
  - [x] Test isolation with independent browser contexts
- [x] **Framework Design**
  - [x] Folder layout (`tests/`, `pages/`, `fixtures/`, `data/`, `utils/`)
  - [x] Page Object Model (POM) implementation
  - [x] Custom fixtures creation
  - [x] Multi-team configuration via environment variables

---

## 3. Tools

- [x] **Postman and Newman:** API testing by hand and from the command line
- [x] **Playwright with TypeScript in VS Code:** UI and API automation
- [x] **Node.js and npm:** Running Playwright and managing packages
- [ ] **Docker:** Running each team's app locally on your laptop
- [ ] **Confluence / Team Wiki:** Storing QA documentation

---

## 4. Deliverable Documents

- [ ] **Produce:** Requirement review notes (questions, gaps, and testability issues found in user stories)
- [ ] **Produce:** Test strategy (first draft) for HelpDesk across all 4 teams
- [ ] **Produce:** Automation framework design (structure, naming, locator rules, tags, local & CI execution)

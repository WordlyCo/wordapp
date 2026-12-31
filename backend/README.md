# Word App Backend
- Welcome to the Word Bird App! Follow this step-by-step guide to get everything running locally.

# How to run

### Step 1: Install Python Dependencies

```bash
pip install -r requirements.txt
```

### Step 2: Create database with docker
```bash
docker-compose up -d
```
#### Once the database is up, apply migrations in a new terminal:
```bash
alembic upgrade head
```

#### Load the word bank:
```bash
python -m app.seed
```
They live in `app/content/words`, one file per level from 1 (easiest) to 10, plus the first lists in `app/content/starter.json`. The format is described in `app/content/bank.py`. Edit them and run the command again to add or fix words; the questions are made for you. The Docker image does this every time it starts.

### Step 3: Run the FastAPI server
```bash
uvicorn app.main:app --reload
```
### Run the tests
```bash
pip install -r requirements-dev.txt
python -m pytest
```
The database tests are skipped unless you point them at an empty database whose name ends in `_test`. They erase it:
```bash
docker exec database createdb -U postgres wordapp_test
TEST_DATABASE_URL=postgresql://postgres:postgres@localhost:5432/wordapp_test python -m pytest
```
GitHub runs all of these, database tests included, on every pull request.

### Deploy
Merge into `main`, then approve the deploy on GitHub. See [infra/README.md](../infra/README.md#deploy-from-github).

### Who can call what
- The app signs in with Amazon Cognito and sends the access token. The API checks it against the public keys of `COGNITO_USER_POOL_ID`, and that it was issued to `COGNITO_CLIENT_ID`.
- A user's database record is created on their first request, from their verified Cognito email.
- Adding or changing words, lists and quizzes needs the `ADMIN_API_KEY` value in an `X-Admin-Key` header.
- Players' reports wait at `GET /api/v1/safety/reports`, which needs the same `X-Admin-Key`. Nothing sends an alert yet, so check it daily: Apple expects a quick answer. Answer each one with `POST /api/v1/safety/reports/{id}/resolve` and an `action`: `dismiss`, `remove` (take down what was reported) or `suspend` (also lock the player out).
- `app/services/text_filter.py` lists the words that players can't use.
- Sentence Duel is off unless `OPENAI_API_KEY` is set. `OPENAI_MODEL` picks the model
  and `DAILY_SENTENCE_LIMIT` caps how many sentences each player can have scored a day.

### If you installed new libraries

Don't forget to do
```bash
pip freeze -> requirements.txt
```
Otherwise I will find you.

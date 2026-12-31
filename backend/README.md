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

### Step 3: Run the FastAPI server
```bash
uvicorn app.main:app --reload
```
### Run the tests
```bash
pip install -r requirements-dev.txt
python -m pytest
```
### Who can call what
- The app signs in with Clerk. The API checks each token against the keys at `CLERK_ISSUER`.
- Clerk webhooks must be signed. Put the signing secret of each Clerk webhook endpoint in `CLERK_WEBHOOK_SECRET`, separated by commas.
- Adding or changing words, lists and quizzes needs the `ADMIN_API_KEY` value in an `X-Admin-Key` header.
- The AI sentence checker is off unless `OPENAI_API_KEY` is set.

### If you installed new libraries

Don't forget to do
```bash
pip freeze -> requirements.txt
```
Otherwise I will find you.

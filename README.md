# Word App

### Project Structure

- frontend (React Native, TypeScript)
- backend (fastAPI, Python)
- infra (AWS setup, TypeScript with CDK)

Frontend is the React Native (Expo) client, and backend is Python using fastAPI.
<br>
Each directory has its own readme you can read for instructions and intro.

### Tests and deploys

GitHub Actions does both; the files are in `.github/workflows`.

- **Every pull request** runs the backend tests against a real PostgreSQL database, the app's typecheck, lint and iPhone bundle, and the AWS setup tests. Merge only when all three jobs pass.
- **Backend and AWS changes on `main`** run the same tests again, then wait for an approval on GitHub before they go to AWS. [infra/README.md](infra/README.md#deploy-from-github) explains how to approve one and how it was set up.
- **The iPhone app** is built and sent to the App Store separately. See [frontend/README.md](frontend/README.md).

### How to commit

Your commit messages should start with the type of the task you worked on.
For example

`chore(back): Added chat bot endpoint`

Here, **chore** indicates the type of work done. In the parenthesis, we include front/back depending on what we worked on. Then, you end it with a colon and your commit message.

### Always start a branch

Always remember to start your own branch, we will have an automated system for branch creation through the task management system (Jira or Trello).

# Have fun!

Don't forget to have fun!

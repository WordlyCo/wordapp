from fastapi import APIRouter
from app.api.users import router as users_routes
from app.api.lists import router as lists_routes
from app.api.words import router as words_routes
from app.api.quizzes import router as quizzes_routes
from app.api.photos import router as photos_routes
from app.api.heist import router as heist_routes
from app.config.env import env

api_router = APIRouter()

api_router.include_router(users_routes, prefix="/users", tags=["Users"])
api_router.include_router(lists_routes, prefix="/lists", tags=["Lists"])
api_router.include_router(words_routes, prefix="/words", tags=["Words"])
api_router.include_router(quizzes_routes, prefix="/quizzes", tags=["Quizzes"])
api_router.include_router(photos_routes, prefix="/photos", tags=["Photos"])
api_router.include_router(heist_routes, prefix="/heist", tags=["Word Heist"])

# The sentence checker spends OpenAI credit, so it exists only when a key is set.
if env.openai_api_key:
    from app.api.llm import router as llm_routes

    api_router.include_router(llm_routes, prefix="/llm", tags=["LLM"])

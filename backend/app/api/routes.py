from fastapi import APIRouter
from app.api.users import router as users_routes
from app.api.lists import router as lists_routes
from app.api.words import router as words_routes
from app.api.quizzes import router as quizzes_routes
from app.api.photos import router as photos_routes
from app.api.duels import router as duels_routes
from app.api.fakes import router as fakes_routes
from app.api.friends import router as friends_routes
from app.api.heist import router as heist_routes
from app.api.levels import router as levels_routes
from app.api.safety import router as safety_routes

api_router = APIRouter()

api_router.include_router(users_routes, prefix="/users", tags=["Users"])
api_router.include_router(lists_routes, prefix="/lists", tags=["Lists"])
api_router.include_router(words_routes, prefix="/words", tags=["Words"])
api_router.include_router(quizzes_routes, prefix="/quizzes", tags=["Quizzes"])
api_router.include_router(photos_routes, prefix="/photos", tags=["Photos"])
api_router.include_router(levels_routes, prefix="/levels", tags=["Levels"])
api_router.include_router(heist_routes, prefix="/heist", tags=["Word Heist"])
api_router.include_router(friends_routes, prefix="/friends", tags=["Friends"])
api_router.include_router(fakes_routes, prefix="/fakes", tags=["Fake or Fact"])
api_router.include_router(duels_routes, prefix="/duels", tags=["Sentence Duel"])
api_router.include_router(safety_routes, prefix="/safety", tags=["Player safety"])

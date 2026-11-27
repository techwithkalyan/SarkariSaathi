from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from src.routes import chat, health, webhook
from src.database.firestore_client import init_firestore

app = FastAPI(title="SarkariSaathi Backend")

import os

origins_env = os.getenv("CORS_ORIGINS", "*")
origins = [origin.strip() for origin in origins_env.split(",")] if origins_env != "*" else ["*"]

# Allow frontend to call you
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Firestore resolution blocks for seconds when credentials are missing, and the
# first check also pays for one-time imports and graph compilation. Both happen
# before the app accepts requests, so no citizen's first check pays for them.
@app.on_event("startup")
async def startup():
    """Warm the database client, the matcher and the agent graph."""
    await init_firestore()

    from src.agent.graph import run_agent

    try:
        await run_agent(
            user_id="startup-warmup",
            language="en",
            profile={
                "age": "18-25",
                "monthly_income": "10000",
                "state": "Bihar",
                "occupation": "farmer",
                "gender": "Female",
                "family_size": 4,
                "has_land": False,
                "land_size_acres": 0,
            },
            message=None,
        )
    except Exception as e:                      # noqa: BLE001 - warm-up is best effort
        print(f"[startup] warm-up check skipped: {e}")

# Mount routes at root AND under /api (Firebase Hosting rewrites /api/** -> Cloud Run)
for _r in (health.router, chat.router, webhook.router):
    app.include_router(_r)
    app.include_router(_r, prefix="/api")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)

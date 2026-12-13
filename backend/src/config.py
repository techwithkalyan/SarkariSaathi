from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    CHROMA_PERSISTENT_PATH: str = "./chroma_db"
    MYSCHEME_API_URL: str = "https://www.myscheme.gov.in/api/schemes"
    SUPPORTED_LANGUAGES: str = "en,hi,te,ta,kn,mr,ml,gu,or,pa,bn,ur,mni,as"

    # --- Firestore vector DB ---
    GCP_PROJECT_ID: str = "sarkarisaathi-687f1"
    FIRESTORE_DATABASE: str = "(default)"
    GOOGLE_APPLICATION_CREDENTIALS: str = ""   # path to service-account JSON (or use ADC)
    VECTOR_DISTANCE: str = "COSINE"            # COSINE | EUCLIDEAN | DOT_PRODUCT

    # --- Models: Gemini answers first, Groq answers when Gemini is spent ---
    GEMINI_API_KEY: str = ""
    GEMINI_MODEL: str = "gemini-3-flash-preview"
    GROQ_API_KEY: str = ""
    GROQ_MODEL: str = "llama-3.3-70b-versatile"
    # Gemini gets a short leash: a cold connection can sit out the whole timeout,
    # and Groq answers the same prompt in ~3s, so waiting longer only delays the
    # citizen. Five seconds still covers Gemini's ~3s warm answers.
    LLM_TIMEOUT_SECONDS: float = 5.0
    # Groq is the fallback that has to finish, so it keeps the room to generate.
    LLM_GROQ_TIMEOUT_SECONDS: float = 15.0
    # After a quota/rate-limit answer, Gemini is skipped for this long so the
    # next question does not pay for another failed call before reaching Groq.
    LLM_GEMINI_COOLDOWN_SECONDS: float = 60.0

    class Config:
        env_file = ".env"
        # A local .env often carries keys this app no longer reads (an old
        # GROQ_API_KEY, for example). Those must not stop the app from booting.
        extra = "ignore"

settings = Settings()

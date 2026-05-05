from pydantic import BaseModel
from pydantic_settings import BaseSettings

class Uvicorn(BaseModel):
    host: str = "0.0.0.0"
    port : int = 8000


class _Settings(BaseSettings):
    uvicorn: Uvicorn = Uvicorn()


settings = _Settings()

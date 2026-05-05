import uvicorn
from settings.settings import settings
from presentations.api.endpoints.fast_api import create_app

def main():
    uvicorn.run(create_app(), host=settings.uvicorn.host, port=settings.uvicorn.port)

if __name__ == "__main__":
    main()

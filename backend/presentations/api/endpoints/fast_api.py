from fastapi import FastAPI, HTTPException, status, responses, requests, Request
from fastapi.middleware.cors import CORSMiddleware
from loguru import logger
from typing import List, Optional
from pydantic import BaseModel
import math


def create_app() -> FastAPI:

    app = FastAPI(
        title="Быстрый маршрут"
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=["*"],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"]
    )

    class TSPRequest(BaseModel):
        cities: dict[str, list[float]]
        start_city: Optional[str] = None

    @app.exception_handler(Exception)
    async def global_exeption(request: Request, exc: Exception):
        logger.error(f"Error: {exc}")

        return responses.JSONResponse(
            status_code=500,
            content={
                "message": "Произошла ошибка на сервере",
                "error": str(exc)
            }
        )
    
    @app.post("/trace")
    async def get_best_trace(request: TSPRequest):
        cities = request.cities
        start = request.start_city

        if not cities:
            raise HTTPException(status_code=400, detail="Список городов пуст")

        if start and start not in cities:
            raise HTTPException(status_code=400, detail="Стартовый город не находится в списке всех городов")
        
        try:
            result = nearest_neighbor_tsp(cities, start)
            return result
        except ValueError as e:
            raise HTTPException(status_code=400, detail=str(e))
        except Exception as e:
            raise
    
    def nearest_neighbor_tsp(cities: dict[str, list[float]], start_city: Optional[str] = None) -> dict:
        if not cities:
            return {"route": [], "distance": 0, "all_distances": {}}
        
        city_names = list(cities.keys())
        
        all_distances = {}
        for i, city1 in enumerate(city_names):
            for city2 in city_names[i+1:]:
                dist = round(distance(cities[city1], cities[city2]))
                all_distances[f"{city1}-{city2}"] = dist
                all_distances[f"{city2}-{city1}"] = dist 
        
        unvisited = set(city_names)
        summary_distance = 0

        current = start_city if start_city and start_city in cities else city_names[0]
        start = current
        route = [current]
        unvisited.remove(current)

        while unvisited:
            nearest = min(unvisited, key=lambda city: distance(cities[current], cities[city]))
            current_distance = distance(cities[current], cities[nearest])
            summary_distance += current_distance
            route.append(nearest)
            unvisited.remove(nearest)
            current = nearest
        
        summary_distance += distance(cities[current], cities[start])
        route.append(start)
        
        return {
            "route": route, 
            "distance": round(summary_distance),
            "all_distances": all_distances,
            "cities": cities
        }

    
    def distance(coord1: list[float], coord2: list[float]) -> float:
        
        lon1, lat1 = coord1
        lon2, lat2 = coord2
        
        R = 6371.0

        lat1_rad = math.radians(lat1)
        lat2_rad = math.radians(lat2)
        delta_lat = math.radians(lat2 - lat1)
        delta_lon = math.radians(lon2 - lon1)
        
        a = math.sin(delta_lat / 2)**2 + math.cos(lat1_rad) * math.cos(lat2_rad) * math.sin(delta_lon / 2)**2
        c = 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))
        
        return R * c
    
    return app

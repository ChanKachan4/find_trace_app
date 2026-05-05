document.addEventListener("DOMContentLoaded", function() {
    const YANDEX_API_KEY = "9fc82891-1aba-4168-a542-f3f8bed99957";
    let graphData = null;
    let currentNetwork = null;
    let currentNodesDataSet = null;
    let currentEdgesDataSet = null;

    document.getElementById("cityForm").addEventListener("submit", async (e) => {
        e.preventDefault();
        
        const citiesText = document.getElementById("cities").value;
        let startCity = document.getElementById("startCity").value.trim();
        let cityList = citiesText.split(",").map(c => c.trim());

        if (startCity) {
            startCity = startCity.charAt(0).toUpperCase() + startCity.slice(1);
        }

        cityList = cityList.map(city => {
            if (city) {
                return city.charAt(0).toUpperCase() + city.slice(1);
            }
            return city;
        });

        const cityCoords = {};

        for (const city of cityList) {
            const coords = await getCoordinates(city);
            if (coords) {
                cityCoords[city] = coords;
            }
        }

        const response = await fetch("http://localhost:8000/trace", {
            method: "POST",
            headers: {"Content-Type": "application/json"},
            body: JSON.stringify({
                cities: cityCoords,
                start_city: startCity || null
            })
        });

        if (!response.ok) {
            const error = await response.json();
            alert(`Ошибка: ${error.detail}`);
            return;
        }

        const result = await response.json();
        graphData = result;
        
        const route = result.route;
        const distance = result.distance;
        
        document.getElementById("routeTitle").classList.remove("hidden");
        
        const list = document.getElementById("routeList");
        list.innerHTML = "";
        route.forEach(city => {
            const li = document.createElement("li");
            li.textContent = city;
            list.appendChild(li);
        });
        
        document.getElementById("totalDistance").innerHTML = `<strong>Общее расстояние: ${distance} км</strong>`;
        
        document.getElementById("visualizeBtn").classList.remove("hidden");
    });

    document.getElementById("visualizeBtn").addEventListener("click", () => {
        if (graphData) {
            showGraph(graphData);
        }
    });

    document.getElementById("closeModal").addEventListener("click", () => {
        document.getElementById("graphModal").classList.add("hidden");
    });

    document.getElementById("replayBtn").addEventListener("click", () => {
        if (graphData && currentNodesDataSet && currentEdgesDataSet) {
            resetGraph(currentNodesDataSet, currentEdgesDataSet);
            animateRoute(graphData.route, currentNodesDataSet, currentEdgesDataSet);
        }
    });

    function showGraph(data) {
        const modal = document.getElementById("graphModal");
        modal.classList.remove("hidden");

        const container = document.getElementById("graphContainer");
        
        const nodes = [];
        const cityNames = Object.keys(data.cities);
        cityNames.forEach(city => {
            nodes.push({
                id: city,
                label: city,
                color: "#cccccc"
            });
        });

        const edges = [];
        const allDistances = data.all_distances;
        const processedPairs = new Set();
        
        for (const [key, dist] of Object.entries(allDistances)) {
            const [city1, city2] = key.split("-");
            const pairKey = [city1, city2].sort().join("-");
            
            if (!processedPairs.has(pairKey)) {
                processedPairs.add(pairKey);
                
                edges.push({
                    id: pairKey,
                    from: city1,
                    to: city2,
                    label: `${dist} км`,
                    color: {color: "#e0e0e0"},
                    width: 1,
                    distance: dist
                });
            }
        }

        const nodesDataSet = new vis.DataSet(nodes);
        const edgesDataSet = new vis.DataSet(edges);
        
        const graphData = {
            nodes: nodesDataSet,
            edges: edgesDataSet
        };

        const options = {
            nodes: {
                shape: "circle",
                size: 40,
                font: {
                    size: 14,
                    color: "#ffffff",
                    face: "Arial",
                    bold: true
                },
                borderWidth: 3,
                shadow: true,
                color: {
                    border: "#2B7CE9",
                    background: "#cccccc",
                    highlight: {
                        border: "#2B7CE9",
                        background: "#D2E5FF"
                    }
                }
            },
            edges: {
                font: {
                    size: 13,
                    align: "top",
                    background: "rgba(255, 255, 255, 0.9)",
                    strokeWidth: 0
                },
                smooth: {
                    type: "continuous",
                    roundness: 0.3
                },
                arrows: {
                    to: {
                        enabled: false
                    }
                },
                labelHighlightBold: false
            },
            physics: {
                enabled: true,
                solver: "forceAtlas2Based",
                forceAtlas2Based: {
                    gravitationalConstant: -80,
                    centralGravity: 0.005,
                    springLength: 300,
                    springConstant: 0.05,
                    avoidOverlap: 1
                },
                stabilization: {
                    iterations: 300,
                    updateInterval: 25
                }
            },
            layout: {
                improvedLayout: true
            }
        };

        const network = new vis.Network(container, graphData, options);
        
        currentNetwork = network;
        currentNodesDataSet = nodesDataSet;
        currentEdgesDataSet = edgesDataSet;
        
        network.once("stabilizationIterationsDone", () => {
            network.setOptions({ physics: false });
            animateRoute(data.route, nodesDataSet, edgesDataSet);
        });
    }

    function resetGraph(nodesDataSet, edgesDataSet) {
        nodesDataSet.forEach(node => {
            nodesDataSet.update({
                id: node.id,
                color: "#cccccc"
            });
        });
        
        edgesDataSet.forEach(edge => {
            edgesDataSet.update({
                id: edge.id,
                color: {color: "#e0e0e0"},
                width: 1
            });
        });
    }

    function animateRoute(route, nodesDataSet, edgesDataSet) {
        let step = 0;
        
        const interval = setInterval(() => {
            if (step >= route.length) {
                clearInterval(interval);
                return;
            }
            
            const currentCity = route[step];
            nodesDataSet.update({
                id: currentCity,
                color: "#4CAF50"
            });
            
            if (step < route.length - 1) {
                const nextCity = route[step + 1];
                const edgeKey = [currentCity, nextCity].sort().join("-");
                
                edgesDataSet.update({
                    id: edgeKey,
                    color: {color: "#4CAF50", highlight: "#45a049"},
                    width: 4
                });
            }
            
            step++;
        }, 1200);
    }

    async function getCoordinates(city) {
        const url = `https://geocode-maps.yandex.ru/1.x/?apikey=${YANDEX_API_KEY}&geocode=${encodeURIComponent(city)}&format=json`;

        try {
            const response = await fetch(url);
            const data = await response.json();
            const point = data.response.GeoObjectCollection.featureMember[0]?.GeoObject.Point.pos;

            if (point) {
                const [lon, lat] = point.split(" ").map(Number);
                return [lon, lat];
            }
        } catch (error) {
            console.error(`Ошибка для города ${city}:`, error);
        }

        return null;
    }
});
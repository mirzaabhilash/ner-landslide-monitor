
// ============================================================
// GEO GARD - NORTHEAST INDIA LANDSLIDE MONITOR
// Regional Weather Monitoring, Risk Estimation and ML Prediction
// ============================================================


// ------------------------------------------------------------
// 1. NORTHEAST INDIA LOCATIONS
// ------------------------------------------------------------

const locations = [
    {
        name: "Assam",
        city: "Guwahati",
        latitude: 26.1445,
        longitude: 91.7362
    },
    {
        name: "Arunachal Pradesh",
        city: "Itanagar",
        latitude: 27.0844,
        longitude: 93.6053
    },
    {
        name: "Manipur",
        city: "Imphal",
        latitude: 24.8170,
        longitude: 93.9368
    },
    {
        name: "Meghalaya",
        city: "Shillong",
        latitude: 25.5788,
        longitude: 91.8933
    },
    {
        name: "Mizoram",
        city: "Aizawl",
        latitude: 23.7271,
        longitude: 92.7176
    },
    {
        name: "Nagaland",
        city: "Kohima",
        latitude: 25.6751,
        longitude: 94.1086
    },
    {
        name: "Tripura",
        city: "Agartala",
        latitude: 23.8315,
        longitude: 91.2868
    },
    {
        name: "Sikkim",
        city: "Gangtok",
        latitude: 27.3389,
        longitude: 88.6065
    }
];


// ------------------------------------------------------------
// 2. WEATHER API
// ------------------------------------------------------------

async function getWeatherData(location) {
    const params = new URLSearchParams({
        latitude: location.latitude,
        longitude: location.longitude,
        current:
            "temperature_2m,relative_humidity_2m," +
            "weather_code,soil_moisture_0_to_7cm",
        daily: "precipitation_sum",
        timezone: "Asia/Kolkata",
        forecast_days: "1"
    });

    const url =
        "https://api.open-meteo.com/v1/forecast?" +
        params.toString();

    try {
        const response = await fetch(url);

        if (!response.ok) {
            throw new Error(
                `Weather API error: ${response.status}`
            );
        }

        const data = await response.json();

        if (!data.current || !data.daily) {
            throw new Error("Weather data is incomplete.");
        }

        return {
            temperature: data.current.temperature_2m,
            humidity: data.current.relative_humidity_2m,
            soilMoisture:
                data.current.soil_moisture_0_to_7cm,
            weatherCode: data.current.weather_code,
            rainfall: data.daily.precipitation_sum?.[0] ?? null,
            rainfallDate: data.daily.time?.[0] ?? null
        };

    } catch (error) {
        console.error(
            `Weather error for ${location.city}:`,
            error
        );

        return null;
    }
}


// ------------------------------------------------------------
// 3. WEATHER DESCRIPTION
// ------------------------------------------------------------

function getWeatherDescription(code) {
    if (code === 0) return "Clear Sky";

    if ([1, 2, 3].includes(code))
        return "Cloudy";

    if ([45, 48].includes(code))
        return "Fog";

    if ([51, 53, 55, 56, 57].includes(code))
        return "Drizzle";

    if ([61, 63, 65, 66, 67].includes(code))
        return "Rain";

    if ([71, 73, 75, 77].includes(code))
        return "Snow";

    if ([80, 81, 82].includes(code))
        return "Rain Showers";

    if ([95, 96, 99].includes(code))
        return "Thunderstorm";

    return "Unknown";
}


// ------------------------------------------------------------
// 4. DATA VALIDATION
// ------------------------------------------------------------

function isValidNumber(value) {
    return (
        typeof value === "number" &&
        Number.isFinite(value)
    );
}


// ------------------------------------------------------------
// 5. RULE-BASED RISK ESTIMATION
// ------------------------------------------------------------

function calculateRisk(
    rainfall,
    soilMoisture,
    humidity
) {
    if (
        !isValidNumber(rainfall) ||
        !isValidNumber(soilMoisture) ||
        !isValidNumber(humidity)
    ) {
        return "UNAVAILABLE";
    }

    let score = 0;

    // Daily rainfall factor

    if (rainfall >= 100) {
        score += 3;
    } else if (rainfall >= 50) {
        score += 2;
    } else if (rainfall >= 20) {
        score += 1;
    }

    // Soil moisture factor

    if (soilMoisture >= 0.40) {
        score += 3;
    } else if (soilMoisture >= 0.30) {
        score += 2;
    } else if (soilMoisture >= 0.20) {
        score += 1;
    }

    // Relative humidity factor

    if (humidity >= 90) {
        score += 2;
    } else if (humidity >= 80) {
        score += 1;
    }

    if (score >= 7) return "CRITICAL";
    if (score >= 5) return "HIGH";
    if (score >= 3) return "MODERATE";

    return "LOW";
}


// ------------------------------------------------------------
// 6. RISK COLOURS
// ------------------------------------------------------------

function getRiskColor(risk) {
    const colors = {
        CRITICAL: "#7f0000",
        HIGH: "#d62828",
        MODERATE: "#d18b00",
        LOW: "#16803c",
        UNAVAILABLE: "#667085"
    };

    return colors[risk] || "#667085";
}


// ------------------------------------------------------------
// 7. SAFE DISPLAY HELPERS
// ------------------------------------------------------------

function displayNumber(value, decimals = 1) {
    return isValidNumber(value)
        ? value.toFixed(decimals)
        : "Unavailable";
}

function displaySoilMoisture(value) {
    return isValidNumber(value)
        ? `${(value * 100).toFixed(1)}%`
        : "Unavailable";
}


// ------------------------------------------------------------
// 8. REGIONAL MONITORING SECTION
// ------------------------------------------------------------

function createRegionalSection() {
    if (document.getElementById("regional-monitoring")) {
        return;
    }

    const section = document.createElement("section");

    section.id = "regional-monitoring";

    section.innerHTML = `
        <h2 class="section-title">
            Northeast Regional Monitoring
        </h2>

        <p style="color:#667085; margin-bottom:18px;">
            Weather observations and prototype risk estimates
            across all eight Northeast Indian states.
        </p>

        <div id="state-grid"
             style="
                display:grid;
                grid-template-columns:
                repeat(auto-fit,minmax(240px,1fr));
                gap:18px;
             ">
        </div>

        <p style="
            color:#667085;
            font-size:12px;
            margin-top:15px;
        ">
            Rainfall represents the daily precipitation total.
            Risk levels are experimental estimates, not official warnings.
        </p>
    `;

    const lowerSection =
        document.querySelector(".lower-section");

    if (lowerSection?.parentNode) {
        lowerSection.parentNode.insertBefore(
            section,
            lowerSection
        );
    } else {
        document.body.appendChild(section);
    }
}


// ------------------------------------------------------------
// 9. CREATE REGIONAL STATE CARD
// ------------------------------------------------------------

function createStateCard(location, data) {
    const risk = calculateRisk(
        data.rainfall,
        data.soilMoisture,
        data.humidity
    );

    const riskColor = getRiskColor(risk);

    const card = document.createElement("div");

    card.style.cssText = `
        background:white;
        border-radius:14px;
        padding:20px;
        box-shadow:0 4px 15px rgba(0,0,0,0.06);
        border-top:5px solid ${riskColor};
    `;

    card.innerHTML = `
        <div style="
            display:flex;
            justify-content:space-between;
            align-items:center;
            margin-bottom:12px;
        ">
            <div>
                <div style="font-size:18px;font-weight:bold;">
                    ${location.name}
                </div>

                <div style="
                    color:#667085;
                    font-size:13px;
                    margin-top:4px;
                ">
                    📍 ${location.city}
                </div>
            </div>

            <div style="
                color:${riskColor};
                font-weight:bold;
                font-size:13px;
            ">
                ${risk}
            </div>
        </div>

        <div style="
            display:grid;
            grid-template-columns:1fr 1fr;
            gap:12px;
            margin-top:15px;
        ">
            <div>
                <div style="color:#667085;font-size:12px;">
                    🌧️ Daily Rainfall
                </div>
                <strong>
                    ${displayNumber(data.rainfall)} mm
                </strong>
            </div>

            <div>
                <div style="color:#667085;font-size:12px;">
                    💧 Soil Moisture
                </div>
                <strong>
                    ${displaySoilMoisture(data.soilMoisture)}
                </strong>
            </div>

            <div>
                <div style="color:#667085;font-size:12px;">
                    🌡️ Temperature
                </div>
                <strong>
                    ${displayNumber(data.temperature)}°C
                </strong>
            </div>

            <div>
                <div style="color:#667085;font-size:12px;">
                    💦 Humidity
                </div>
                <strong>
                    ${displayNumber(data.humidity, 0)}%
                </strong>
            </div>
        </div>

        <div style="
            margin-top:15px;
            padding-top:12px;
            border-top:1px solid #eee;
            color:#667085;
            font-size:13px;
        ">
            Weather:
            <strong>
                ${getWeatherDescription(data.weatherCode)}
            </strong>
        </div>

        <div style="
            color:#667085;
            font-size:11px;
            margin-top:8px;
        ">
            Rainfall date: ${data.rainfallDate || "Unavailable"}
        </div>
    `;

    return card;
}


// ------------------------------------------------------------
// 10. UPDATE REGIONAL MONITORING
// ------------------------------------------------------------

async function updateRegionalMonitoring() {
    console.log("Updating Northeast regional monitoring...");

    const stateGrid =
    document.getElementById("regional-monitoring");

    if (!stateGrid) return;

    stateGrid.innerHTML =
        "<p>Loading regional weather data...</p>";

    const results = await Promise.all(
        locations.map(location => getWeatherData(location))
    );

    stateGrid.innerHTML = "";

    let highRiskCount = 0;
    let moderateRiskCount = 0;

    results.forEach((data, index) => {
        const location = locations[index];

        if (!data) {
            const errorCard = document.createElement("div");

            errorCard.style.cssText = `
                background:white;
                padding:20px;
                border-radius:14px;
                border-top:5px solid #667085;
            `;

            errorCard.innerHTML = `
                <strong>${location.name}</strong>
                <p style="color:#667085;margin-top:8px;">
                    Weather data unavailable.
                </p>
            `;

            stateGrid.appendChild(errorCard);
            return;
        }

        stateGrid.appendChild(
            createStateCard(location, data)
        );

        const risk = calculateRisk(
            data.rainfall,
            data.soilMoisture,
            data.humidity
        );

        if (risk === "HIGH" || risk === "CRITICAL") {
            highRiskCount++;
        }

        if (risk === "MODERATE") {
            moderateRiskCount++;
        }
    });

    console.log("High/Critical locations:", highRiskCount);
    console.log("Moderate locations:", moderateRiskCount);
}


// ------------------------------------------------------------
// 11. MAIN DASHBOARD
// ------------------------------------------------------------

function setText(id, value) {
    const element = document.getElementById(id);

    if (element) {
        element.textContent = value;
    }
}

async function updateDashboard() {
    const guwahati = locations[0];

    const data = await getWeatherData(guwahati);

    if (!data) {
        setText("risk-value", "DATA UNAVAILABLE");

        const alertBox =
            document.getElementById("alert-box");

        if (alertBox) {
            alertBox.className = "alert alert-warning";
            alertBox.textContent =
                "Weather data unavailable. Risk estimate cannot be calculated.";
        }

        return;
    }

    const risk = calculateRisk(
        data.rainfall,
        data.soilMoisture,
        data.humidity
    );

    setText("temperature-value",
        displayNumber(data.temperature));

    setText("rainfall-value",
        displayNumber(data.rainfall));

    setText("soil-value",
        isValidNumber(data.soilMoisture)
            ? (data.soilMoisture * 100).toFixed(1)
            : "Unavailable");

    setText("weather-value",
        getWeatherDescription(data.weatherCode));

    setText("risk-value", risk);

    setText(
        "rainfall-status",
        isValidNumber(data.rainfall)
            ? "Daily precipitation total"
            : "Data unavailable"
    );

    setText(
        "soil-status",
        isValidNumber(data.soilMoisture)
            ? "Live weather estimate"
            : "Data unavailable"
    );

    setText("temperature-status", "Live weather data");
    setText("weather-status", "Live weather");

    const alertBox =
        document.getElementById("alert-box");

    if (!alertBox) return;

    if (risk === "UNAVAILABLE") {
        alertBox.className = "alert alert-warning";

        alertBox.innerHTML = `
            <strong>DATA UNAVAILABLE</strong>
            <small>
                Some environmental readings are missing.
                A risk estimate cannot be calculated.
            </small>
        `;
    } else if (risk === "HIGH" || risk === "CRITICAL") {
        alertBox.className = "alert alert-danger";

        alertBox.innerHTML = `
            <strong>${risk} ESTIMATED RISK</strong>
            <small>
                Current environmental indicators suggest
                increased risk. Continue monitoring conditions.
            </small>
        `;
    } else if (risk === "MODERATE") {
        alertBox.className = "alert alert-warning";

        alertBox.innerHTML = `
            <strong>MODERATE ESTIMATED RISK</strong>
            <small>
                Continue monitoring rainfall and
                other environmental indicators.
            </small>
        `;
    } else {
        alertBox.className = "alert alert-warning";

        alertBox.innerHTML = `
            <strong>LOW ESTIMATED RISK</strong>
            <small>
                The prototype currently estimates a lower
                risk from the available indicators.
            </small>
        `;
    }

    console.log("Guwahati estimated risk:", risk);
}


// ============================================================
// 12. INTERACTIVE NORTHEAST INDIA RISK MAP
// ============================================================

let riskMap = null;

let mapMarkers = [];

function getMapRiskColor(risk) {
    return getRiskColor(risk);
}


async function initializeRiskMap() {
    const mapElement =
        document.getElementById("risk-map");

    if (!mapElement) {
        console.log("Risk map container not found.");
        return;
    }

    if (typeof L === "undefined") {
        console.error("Leaflet library is not loaded.");
        return;
    }

    if (riskMap) {
        riskMap.remove();
        riskMap = null;
        mapMarkers = [];
    }

    riskMap = L.map("risk-map").setView(
        [25.5, 91.5],
        6
    );

    L.tileLayer(
        "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
        {
            attribution:
                "&copy; OpenStreetMap contributors"
        }
    ).addTo(riskMap);

    const results = await Promise.all(
        locations.map(location => getWeatherData(location))
    );

    results.forEach((data, index) => {
        const location = locations[index];

        if (!data) {
            console.log(
                "No map data for:",
                location.city
            );
            return;
        }

        const risk = calculateRisk(
            data.rainfall,
            data.soilMoisture,
            data.humidity
        );

        const markerColor = getMapRiskColor(risk);

        // IMPORTANT:
        // Use latitude and longitude, not lat and lon.

        const marker = L.circleMarker(
            [
                location.latitude,
                location.longitude
            ],
            {
                radius: 12,
                fillColor: markerColor,
                color: "#ffffff",
                weight: 3,
                opacity: 1,
                fillOpacity: 0.9
            }
        ).addTo(riskMap);

        marker.bindPopup(`
            <div style="
                min-width:220px;
                font-family:Arial,sans-serif;
            ">
                <h3 style="margin:0 0 6px 0;">
                    ${location.city}
                </h3>

                <div style="color:#555;margin-bottom:10px;">
                    ${location.name}
                </div>

                <hr>

                <strong>Estimated Risk:</strong>
                <span style="
                    color:${markerColor};
                    font-weight:bold;
                ">
                    ${risk}
                </span>

                <br><br>

                🌧️ <strong>Daily Rainfall:</strong>
                ${displayNumber(data.rainfall)} mm

                <br><br>

                💧 <strong>Soil Moisture:</strong>
                ${displaySoilMoisture(data.soilMoisture)}

                <br><br>

                🌡️ <strong>Temperature:</strong>
                ${displayNumber(data.temperature)}°C

                <br><br>

                💦 <strong>Humidity:</strong>
                ${displayNumber(data.humidity, 0)}%

                <br><br>

                ☁️ <strong>Weather:</strong>
                ${getWeatherDescription(data.weatherCode)}

                <hr>

                <small>
                    Experimental estimate, not an official warning.
                </small>
            </div>
        `);

        mapMarkers.push(marker);
    });

    setTimeout(() => {
        if (riskMap) {
            riskMap.invalidateSize();
        }
    }, 200);

    console.log(
        "Northeast India Risk Map initialized successfully."
    );
}


// ============================================================
// 13. LIVE WEATHER FOR ML INPUT
// ============================================================

async function getLivePrecipitation() {
    try {
        const data = await getWeatherData(locations[0]);

        if (!data || !isValidNumber(data.rainfall)) {
            throw new Error(
                "Guwahati daily rainfall is unavailable."
            );
        }

        const precipitationInput =
            document.getElementById("ml-precipitation");

        if (precipitationInput) {
            precipitationInput.value = data.rainfall;
        }

        console.log(
            "Guwahati daily rainfall added to ML input:",
            data.rainfall
        );

        return data.rainfall;

    } catch (error) {
        console.error("Live precipitation error:", error);
        return null;
    }
}


// ============================================================
// 14. RANDOM FOREST ML PREDICTION
// ============================================================

async function getMLPrediction() {
    const resultBox =
        document.getElementById("ml-result");

    if (!resultBox) {
        console.error("ML result element not found.");
        return;
    }

    resultBox.innerHTML =
        "<p>Generating ML prediction...</p>";

    try {
        // Obtain live daily rainfall for Guwahati.
        const precipitation = await getLivePrecipitation();

        if (!isValidNumber(precipitation)) {
            throw new Error(
                "Unable to obtain live rainfall data."
            );
        }

        const fields = {
            Curvature: "ml-curvature",
            Slope: "ml-slope",
            Aspect: "ml-aspect",
            Elevation: "ml-elevation",
            NDVI: "ml-ndvi",
            LULC: "ml-lulc"
        };

        const data = {
            Precipitation: precipitation
        };

        for (const [feature, elementId] of Object.entries(fields)) {
            const element =
                document.getElementById(elementId);

            if (!element || element.value.trim() === "") {
                throw new Error(
                    `Please enter a value for ${feature}.`
                );
            }

            const value = Number(element.value);

            if (!Number.isFinite(value)) {
                throw new Error(
                    `Invalid value for ${feature}.`
                );
            }

            data[feature] = value;
        }

        console.log("Sending ML input:", data);

        const response = await fetch("/predict", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(data)
        });

        if (!response.ok) {
            throw new Error(
                `Prediction API returned status ${response.status}.`
            );
        }

        const result = await response.json();

        if (
            !result ||
            result.success === false ||
            !result.probabilities
        ) {
            throw new Error(
                result.error || "Invalid prediction response."
            );
        }

        console.log("ML Prediction:", result);

        const probabilities = result.probabilities;

        resultBox.innerHTML = `
            <h3>🤖 AI Landslide Prediction</h3>

            <p>
                <strong>Risk Category:</strong>
                ${result.risk ?? "Unavailable"}
            </p>

            <p>
                <strong>Prediction Class:</strong>
                ${result.prediction ?? "Unavailable"}
            </p>

            <hr>

            <p><strong>Model Output Scores</strong></p>

            <p>Class 1: ${probabilities["1"] ?? "N/A"}%</p>
            <p>Class 2: ${probabilities["2"] ?? "N/A"}%</p>
            <p>Class 3: ${probabilities["3"] ?? "N/A"}%</p>

            <p style="color:green;">
                Prediction generated successfully.
            </p>

            <small style="color:#667085;">
                Experimental model output trained using a
                Raigad, Maharashtra dataset. These scores
                are not verified probabilities of an actual
                landslide in Northeast India.
            </small>
        `;

    } catch (error) {
        console.error("ML prediction error:", error);

        resultBox.innerHTML = `
            <p style="color:#c62828;">
                ❌ Could not generate ML prediction.
            </p>

            <p>
                ${error.message}
            </p>

            <small>
                Check the Flask API and browser console
                for more information.
            </small>
        `;
    }
}


// ============================================================
// 15. APPLICATION STARTUP
// ============================================================

function startApplication() {
    createRegionalSection();

    updateDashboard();
    updateRegionalMonitoring();
    initializeRiskMap();

    // Refresh weather, dashboard, regional cards and map.
    setInterval(() => {
        updateDashboard();
        updateRegionalMonitoring();
        initializeRiskMap();
    }, 10 * 60 * 1000);
}

if (document.readyState === "loading") {
    document.addEventListener(
        "DOMContentLoaded",
        startApplication
    );
} else {
    startApplication();
}

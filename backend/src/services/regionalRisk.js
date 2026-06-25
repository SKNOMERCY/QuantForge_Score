const states = [
  "Maharashtra",
  "Karnataka",
  "Tamil Nadu",
  "Gujarat",
  "Rajasthan",
  "Uttar Pradesh",
  "Bihar",
  "Odisha",
  "Telangana",
  "West Bengal"
];

function hashText(text) {
  return Array.from(text || "district").reduce((sum, char) => sum + char.charCodeAt(0), 0);
}

export function getRegionalRisk({ state = "Maharashtra", district = "Pune" } = {}) {
  const seed = hashText(`${state}-${district}`);
  const weatherRisk = 25 + (seed % 58);
  const agriculturalRisk = 20 + ((seed * 7) % 65);
  const economicRisk = 18 + ((seed * 11) % 55);
  const weatherScore = Math.round(100 - weatherRisk * 0.75);

  const heatmap = states.map((stateName, index) => ({
    state: stateName,
    district: index % 2 === 0 ? "Central" : "Rural Belt",
    score: Math.max(20, Math.min(92, 90 - ((seed + index * 13) % 70))),
    risk: ["Low", "Medium", "High"][(seed + index) % 3]
  }));

  return {
    state,
    district,
    weather_score: weatherScore,
    weather_risk: weatherRisk,
    agricultural_risk: agriculturalRisk,
    economic_risk: economicRisk,
    overall_risk:
      weatherRisk > 68 || agriculturalRisk > 72
        ? "High"
        : weatherRisk > 45 || economicRisk > 48
          ? "Medium"
          : "Low",
    heatmap
  };
}

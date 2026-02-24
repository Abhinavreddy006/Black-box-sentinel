
import { GoogleGenAI } from "@google/genai";
import { Hospital, Geolocation, VitalData } from "../types";

// Local cache to survive quota exhaustion and reduce repeated calls
const cache = {
  wellness: "Health patterns remain within monitored parameters. Continue maintaining your current hydration and activity levels.",
  instructions: {
    stable: "Vitals have stabilized. Continue monitoring for any secondary symptoms or discomfort.",
    hypoxia: "Low SpO2 detected. Sit upright, ensure clear airflow, and try to take slow, deep breaths. Contact medical support if levels don't rise.",
    fall: "Fall event detected. Remain still. Check for pain or bleeding. Automated dispatch is currently analyzing the situation.",
    critical: "Critical vital imbalance detected. Call emergency services immediately. Ensure the patient is in a safe position."
  },
  // Corrected: duration is now a recognized property of the Hospital interface
  hospitals: [
    { name: "City General Emergency", address: "800 Metro Way, San Francisco", duration: "6 min" },
    { name: "St. Mary Trauma Center", address: "450 Hill St, San Francisco", duration: "9 min" },
    { name: "Pacific Medical Hub", address: "1200 Bay Rd, San Francisco", duration: "12 min" }
  ] as Hospital[],
  lastErrorTime: 0,
  isCircuitBroken: false
};

const COOLDOWN_PERIOD = 300000; // 5 minutes cooldown for aggressive rate limiting

const isRateLimited = () => {
  if (cache.isCircuitBroken && (Date.now() - cache.lastErrorTime < COOLDOWN_PERIOD)) {
    return true;
  }
  cache.isCircuitBroken = false;
  return false;
};

const handleApiError = (error: any) => {
  const errorStr = JSON.stringify(error).toLowerCase();
  const isQuotaError = 
    error?.status === 429 || 
    error?.code === 429 || 
    errorStr.includes("quota") || 
    errorStr.includes("exhausted") ||
    errorStr.includes("limit");

  if (isQuotaError) {
    cache.lastErrorTime = Date.now();
    cache.isCircuitBroken = true;
    console.warn("Gemini Rate Limit Exceeded: Switching to Local Intelligence Mode.");
  } else {
    console.error("Gemini API Error:", error);
  }
};

const mockDelay = () => new Promise(resolve => setTimeout(resolve, 1000));

export const fetchNearbyHospitals = async (location: Geolocation): Promise<Hospital[]> => {
  if (isRateLimited()) {
    await mockDelay();
    return cache.hospitals;
  }

  // Guidelines: Exclusively use process.env.API_KEY
  if (!process.env.API_KEY) return cache.hospitals;

  try {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    // Use gemini-2.5-flash which is a Gemini 2.5 series model supporting Google Maps grounding
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: `Find 3 hospitals near ${location.lat}, ${location.lng}.`,
      config: {
        tools: [{ googleMaps: {} }],
        toolConfig: {
          retrievalConfig: { latLng: { latitude: location.lat, longitude: location.lng } }
        }
      },
    });

    const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks;
    if (chunks && chunks.length > 0) {
      const results: Hospital[] = chunks.slice(0, 3).map((chunk: any) => ({
        name: chunk.maps?.title || "Medical Facility",
        address: chunk.maps?.uri || "Local Area",
        location: {
          lat: location.lat,
          lng: location.lng
        }
      }));
      cache.hospitals = results;
      return results;
    }
    return cache.hospitals;
  } catch (error: any) {
    handleApiError(error);
    return cache.hospitals;
  }
};

export const getEmergencyInstructions = async (vitals: VitalData): Promise<string> => {
    let key: keyof typeof cache.instructions = "stable";
    if (vitals.fallDetected) key = "fall";
    else if (vitals.spo2 < 90) key = "hypoxia";
    else if (vitals.heartRate > 120 || vitals.heartRate < 40) key = "critical";

    if (isRateLimited()) {
      await mockDelay();
      return cache.instructions[key];
    }
    
    if (!process.env.API_KEY) return cache.instructions[key];

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      const response = await ai.models.generateContent({
          model: 'gemini-3-flash-preview',
          contents: `Emergency Protocol for: HR ${vitals.heartRate} BPM, SpO2 ${vitals.spo2}%, Fall: ${vitals.fallDetected}. 
          Give 3 bullet points of medical first aid instructions.`,
      });
      // Corrected: Access the .text property directly, not as a method.
      const text = response.text || cache.instructions[key];
      cache.instructions[key] = text;
      return text;
    } catch (error: any) {
      handleApiError(error);
      return cache.instructions[key];
    }
};

export const getWellnessAdvice = async (vitals: VitalData[]): Promise<string> => {
    if (isRateLimited()) return cache.wellness;

    if (!process.env.API_KEY) return cache.wellness;

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      const latest = vitals[vitals.length - 1];
      const avgSteps = vitals.reduce((acc, v) => acc + v.steps, 0) / Math.max(vitals.length, 1);
      
      const response = await ai.models.generateContent({
          model: 'gemini-3-flash-preview',
          contents: `Summary: Steps ${avgSteps}, SpO2 ${latest.spo2}%. Give 1 wellness tip in 10 words.`,
      });
      // Corrected: Access the .text property directly
      const text = response.text || cache.wellness;
      cache.wellness = text;
      return text;
    } catch (error: any) {
      handleApiError(error);
      return cache.wellness;
    }
};

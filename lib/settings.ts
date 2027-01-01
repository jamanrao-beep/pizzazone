import { getDb } from "./db";
import { isValidHttpsUrl } from "./format";

export interface RestaurantSettings {
  restaurantName: string;
  googleReviewUrl: string;
  googleReviewUrlSource: "database" | "env" | "unconfigured";
}

export function getRestaurantSettings(): RestaurantSettings {
  const envReviewUrl = process.env.GOOGLE_REVIEW_URL?.trim() ?? "";

  try {
    const db = getDb();
    const rows = db.prepare("SELECT key, value FROM restaurant_settings").all();
    const map = new Map<string, string>();
    for (const row of rows) {
      if (typeof row.key === "string" && typeof row.value === "string") {
        map.set(row.key, row.value);
      }
    }

    const restaurantName = map.get("restaurant_name")?.trim() || "Pizza Zone, Begumpet";
    const dbReviewUrl = map.get("google_review_url")?.trim() ?? "";

    if (dbReviewUrl && isValidHttpsUrl(dbReviewUrl)) {
      return {
        restaurantName,
        googleReviewUrl: dbReviewUrl,
        googleReviewUrlSource: "database",
      };
    }

    if (envReviewUrl && isValidHttpsUrl(envReviewUrl)) {
      return {
        restaurantName,
        googleReviewUrl: envReviewUrl,
        googleReviewUrlSource: "env",
      };
    }

    return {
      restaurantName,
      googleReviewUrl: "",
      googleReviewUrlSource: "unconfigured",
    };
  } catch (err) {
    console.warn("Falling back to default restaurant settings:", err instanceof Error ? err.message : err);
    return {
      restaurantName: "Pizza Zone, Begumpet",
      googleReviewUrl: envReviewUrl && isValidHttpsUrl(envReviewUrl) ? envReviewUrl : "",
      googleReviewUrlSource:
        envReviewUrl && isValidHttpsUrl(envReviewUrl) ? "env" : "unconfigured",
    };
  }
}

export function saveRestaurantSettings(input: {
  googleReviewUrl: string;
  restaurantName?: string;
}): RestaurantSettings {
  const db = getDb();
  const now = new Date().toISOString();
  const upsert = db.prepare(`
    INSERT INTO restaurant_settings (key, value, updated_at)
    VALUES (?, ?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
  `);

  upsert.run("google_review_url", input.googleReviewUrl.trim(), now);
  if (input.restaurantName && input.restaurantName.trim()) {
    upsert.run("restaurant_name", input.restaurantName.trim(), now);
  }

  return getRestaurantSettings();
}

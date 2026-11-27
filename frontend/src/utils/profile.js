/**
 * The fields a check needs. Mirrors the required fields in the backend's
 * UserProfile model, so a page never calls /chat with a half-filled profile.
 */
export const isProfileComplete = (profile = {}) =>
  Boolean(profile.age && profile.monthly_income && profile.state && profile.occupation);

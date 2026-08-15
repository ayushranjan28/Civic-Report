export const PRIORITY_WEIGHTS = {
  SAFETY_RISK: {
    HIGH: 30,
    MEDIUM: 15,
    LOW: 0
  },
  SEVERITY: {
    CRITICAL: 20,
    HIGH: 15,
    MEDIUM: 10,
    LOW: 0
  },
  REPORT_COUNT_MULTIPLIER: 2, // Per report attached to the cluster
  REPORT_COUNT_MAX: 20, // Max points from report volume
  DURATION_DAYS_MULTIPLIER: 1, // Per day the cluster is open
  DURATION_DAYS_MAX: 10, // Max points from duration
  NEAR_SENSITIVE_LOCATION: 10, // Flat points if near a school/hospital
  RECURRENCE: 10, // Flat points if it's a recurring issue
  WEATHER_RISK: 5, // Flat points if weather exacerbates it
  POPULATION_IMPACT: {
    HIGH: 10, // > 500 people
    MEDIUM: 5, // > 50 people
    LOW: 0 // <= 50 people
  }
};

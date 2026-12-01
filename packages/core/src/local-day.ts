// Aliasy dla modułu żywienia — jedynym źródłem dat dnia (Europe/Warsaw) jest ./calendar.
export {
  APP_TIME_ZONE,
  isIsoDate as isDay,
  todayLocal as localDay,
  addDays,
  daysBetween,
  dayRange,
} from "./calendar";

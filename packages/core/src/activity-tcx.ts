// Parser TCX (Garmin Training Center) bez DOMParser — działa w przeglądarce, Node i React Native/Hermes.
// Czyta <Activity>/<Lap>/<Track>/<Trackpoint>: czas, pozycja, wysokość, dystans z urządzenia, tętno,
// kadencja i moc (rozszerzenie ActivityExtension/TPX). Plik bez czasu w punktach odrzucamy.

import { openTag, tagNumber, tagText, xmlElements } from "./activity-gpx";
import { sportFromKey } from "./sport-map";
import {
  ActivityParseError,
  MAX_ACTIVITY_LAPS,
  MAX_ACTIVITY_POINTS,
  isPlausibleActivityTime,
  parseXmlTime,
  normalizeRunCadence,
  sanitizeSampleValues,
  type ActivityLap,
  type ActivitySample,
  type ActivitySport,
  type ParsedActivity,
} from "./activity-model";

/** Sport z atrybutu <Activity Sport="…"> (Running, Biking, Other) i nazwy w <Notes>/<Name>. */
export function tcxSport(sport: string | undefined): ActivitySport {
  const v = (sport ?? "").trim().toLowerCase();
  if (v === "") return "run";
  return sportFromKey(v);
}

function positive(n: number | undefined): number | undefined {
  return n !== undefined && n > 0 ? n : undefined;
}

/**
 * Atrybut Sport z pierwszego znacznika <Activity …>, który go ma — jak dawny regex
 * `<Activity\b[^>]*\bSport\s*=\s*["']([^"']+)["']`, ale bez przewijania pliku od każdego `<Activity`.
 */
function activitySportAttr(xml: string): string | undefined {
  for (let from = 0; from < xml.length; ) {
    const tag = openTag(xml, "Activity", from);
    if (!tag) return undefined;
    // `[^>]*` jest zachłanne: wygrywa ostatnie `Sport=` w znaczniku; wartość może sięgać za `>` (do cudzysłowu)
    // (atrybuty zaczynają się znakiem spoza \w, więc \b na początku wycinka działa jak w całym tekście)
    const value = /[^"']+(?=["'])/y;
    let sport: string | undefined;
    for (const m of xml.slice(tag.attrsStart, tag.attrsEnd).matchAll(/\bSport\s*=\s*["']/gi)) {
      value.lastIndex = tag.attrsStart + m.index + m[0].length;
      sport = value.exec(xml)?.[0] ?? sport;
    }
    if (sport !== undefined) return sport;
    from = tag.next;
  }
  return undefined;
}

/** Parsuje tekst pliku TCX do wspólnego modelu aktywności. */
export function parseTcx(xml: string): ParsedActivity {
  const text = xml.replace(/^﻿/, "");
  if (!text.trim()) throw new ActivityParseError("EMPTY");
  if (!/<(?:[\w-]+:)?TrainingCenterDatabase\b/i.test(text)) throw new ActivityParseError("NOT_TCX");

  const actStart = text.search(/<(?:[\w-]+:)?Activity\b/i);
  if (actStart < 0) throw new ActivityParseError(/<(?:[\w-]+:)?Courses?\b/i.test(text) ? "NO_TIME" : "EMPTY");
  const actXml = text.slice(actStart);
  const sportAttr = activitySportAttr(actXml);
  const firstLap = actXml.search(/<(?:[\w-]+:)?Lap\b/i);
  const head = firstLap < 0 ? actXml : actXml.slice(0, firstLap);
  const title = tagText(head, "Name|Notes") || null;
  const sport = tcxSport(sportAttr);

  const raw: { ms: number; sample: Omit<ActivitySample, "t"> }[] = [];
  const lapRaw: { startMs: number; lap: Omit<ActivityLap, "startT"> }[] = [];
  let points = 0;
  let lapCount = 0;

  for (const { attrs: lapAttrs, body: lapXml } of xmlElements(actXml, "Lap")) {
    if (++lapCount > MAX_ACTIVITY_LAPS) throw new ActivityParseError("TOO_BIG");
    const startAttr = /\bStartTime\s*=\s*["']([^"']+)["']/i.exec(lapAttrs)?.[1];
    const startMs = startAttr ? parseXmlTime(startAttr) : NaN;
    for (const { body } of xmlElements(lapXml, "Trackpoint")) {
      if (++points > MAX_ACTIVITY_POINTS) throw new ActivityParseError("TOO_BIG");
      const time = tagText(body, "Time");
      const ms = time ? parseXmlTime(time) : NaN;
      if (!isPlausibleActivityTime(ms)) continue;
      const sample: Omit<ActivitySample, "t"> = {};
      const lat = tagNumber(body, "LatitudeDegrees");
      const lon = tagNumber(body, "LongitudeDegrees");
      if (lat !== undefined && lon !== undefined && Math.abs(lat) <= 90 && Math.abs(lon) <= 180 && !(lat === 0 && lon === 0)) {
        sample.lat = lat;
        sample.lon = lon;
      }
      const ele = tagNumber(body, "AltitudeMeters");
      if (ele !== undefined) sample.ele = ele;
      const dist = tagNumber(body, "DistanceMeters");
      if (dist !== undefined && dist >= 0) sample.dist = dist;
      const hrBlock = tagText(body, "HeartRateBpm");
      const hr = positive(hrBlock !== undefined ? tagNumber(hrBlock, "Value") ?? Number(hrBlock) : undefined);
      if (hr !== undefined && Number.isFinite(hr)) sample.hr = hr;
      // RunCadence w rozszerzeniu to kroki jednej nogi (jak w GPX) — normalizeRunCadence podwaja; Cadence (rower) bez zmian
      const cad = positive(tagNumber(body, "RunCadence|Cadence"));
      if (cad !== undefined) sample.cad = cad;
      const pow = tagNumber(body, "Watts");
      if (pow !== undefined && pow >= 0) sample.pow = pow;
      const spd = tagNumber(body, "Speed");
      if (spd !== undefined && spd >= 0) sample.spd = spd;
      sanitizeSampleValues(sample);
      raw.push({ ms, sample });
    }
    const timerS = tagNumber(lapXml, "TotalTimeSeconds");
    const avgHrText = tagText(lapXml, "AverageHeartRateBpm");
    const maxHrText = tagText(lapXml, "MaximumHeartRateBpm");
    const num = (s: string | undefined) => {
      if (s === undefined) return null;
      const n = Number((tagText(s, "Value") ?? s).replace(",", "."));
      return Number.isFinite(n) && n > 0 ? n : null;
    };
    const trigger = tagText(lapXml, "TriggerMethod");
    const intensity = tagText(lapXml, "Intensity");
    if (Number.isFinite(startMs) && timerS !== undefined && timerS >= 0) {
      lapRaw.push({
        startMs,
        lap: {
          elapsedS: timerS,
          timerS,
          distanceM: positive(tagNumber(lapXml, "DistanceMeters")) ?? null,
          avgHr: num(avgHrText),
          maxHr: num(maxHrText),
          avgPower: null,
          avgCadence: null,
          trigger: trigger ? trigger.toLowerCase() : null,
          // TCX knows two roles: Active and Resting
          ...(intensity ? { intensity: /^rest/i.test(intensity) ? "rest" : "active" } : {}),
        },
      });
    }
  }

  if (points === 0) throw new ActivityParseError("EMPTY");
  if (raw.length === 0) throw new ActivityParseError("NO_TIME");

  raw.sort((a, b) => a.ms - b.ms);
  const startMs = raw[0]!.ms;
  const samples = normalizeRunCadence(
    raw.map(({ ms, sample }) => ({ t: (ms - startMs) / 1000, ...sample })),
    sport,
  );
  const laps: ActivityLap[] = lapRaw
    .sort((a, b) => a.startMs - b.startMs)
    .map(({ startMs: s, lap }) => ({ startT: Math.max(0, (s - startMs) / 1000), ...lap }));

  return {
    format: "tcx",
    sport,
    title,
    startedAt: new Date(startMs).toISOString(),
    samples,
    laps,
    device: {},
  };
}

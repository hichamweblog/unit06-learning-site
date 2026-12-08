import unitSources from './source-of-truth.json';
import { normalizeUnit, type Unit } from './normalize';

export const units: Unit[] = unitSources
  .map((source) => normalizeUnit(source))
  .sort((a, b) => a.number - b.number);

export const publishedUnits = units.filter((unit) => unit.status === 'published');

export const defaultUnit = getUnit('unit-06') ?? publishedUnits[0];

export function getUnit(slug: string | undefined): Unit | undefined {
  if (!slug) return undefined;
  return units.find((unit) => unit.slug === slug);
}

export function requireUnit(slug: string | undefined): Unit {
  const unit = getUnit(slug);
  if (!unit) throw new Error(`الوحدة غير موجودة: ${slug ?? 'بدون معرّف'}`);
  return unit;
}

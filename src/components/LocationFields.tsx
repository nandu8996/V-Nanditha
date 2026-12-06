import { useMemo } from 'react';
import type { LocationItem } from '../types';
import { useLanguage } from '../context/LanguageContext';

interface LocationFieldsProps {
  locations: LocationItem[];
  stateValue: string;
  districtValue: string;
  cityValue: string;
  areaValue: string;
  onChange: (next: { state: string; district: string; city: string; area: string }) => void;
  allowAny?: boolean;
  required?: boolean;
  idPrefix?: string;
}

export function LocationFields({
  locations,
  stateValue,
  districtValue,
  cityValue,
  areaValue,
  onChange,
  allowAny = false,
  required = false,
  idPrefix = 'loc',
}: LocationFieldsProps) {
  const { t } = useLanguage();

  const states = useMemo(() => {
    return Array.from(new Set(locations.map((l) => l.state))).sort();
  }, [locations]);

  const districts = useMemo(() => {
    const filtered = stateValue ? locations.filter((l) => l.state === stateValue) : locations;
    return Array.from(new Set(filtered.map((l) => l.district))).sort();
  }, [locations, stateValue]);

  const cities = useMemo(() => {
    const filtered = locations.filter((l) => {
      if (stateValue && l.state !== stateValue) return false;
      if (districtValue && l.district !== districtValue) return false;
      return true;
    });
    return Array.from(new Set(filtered.map((l) => l.city))).sort();
  }, [locations, stateValue, districtValue]);

  const areas = useMemo(() => {
    const filtered = locations.filter((l) => {
      if (stateValue && l.state !== stateValue) return false;
      if (districtValue && l.district !== districtValue) return false;
      if (cityValue && l.city !== cityValue) return false;
      return true;
    });
    return Array.from(new Set(filtered.map((l) => l.area))).sort();
  }, [locations, stateValue, districtValue, cityValue]);

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      <div>
        <label htmlFor={`${idPrefix}-state`} className="block text-sm font-medium text-neutral-700 mb-1.5">
          {t('stateLabel')} {required && <span className="text-red-600">*</span>}
        </label>
        <select
          id={`${idPrefix}-state`}
          value={stateValue}
          required={required}
          onChange={(e) =>
            onChange({
              state: e.target.value,
              district: '',
              city: '',
              area: '',
            })
          }
          className="w-full min-h-[44px] px-3 py-2 bg-white border border-neutral-300 rounded-lg text-sm text-neutral-900 focus:outline-none focus:border-red-600 focus:ring-2 focus:ring-red-600/20"
        >
          <option value="">{allowAny ? t('anyOption') : `Select ${t('stateLabel')}`}</option>
          {states.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor={`${idPrefix}-district`} className="block text-sm font-medium text-neutral-700 mb-1.5">
          {t('districtLabel')} {required && <span className="text-red-600">*</span>}
        </label>
        <select
          id={`${idPrefix}-district`}
          value={districtValue}
          required={required}
          onChange={(e) =>
            onChange({
              state: stateValue,
              district: e.target.value,
              city: '',
              area: '',
            })
          }
          className="w-full min-h-[44px] px-3 py-2 bg-white border border-neutral-300 rounded-lg text-sm text-neutral-900 focus:outline-none focus:border-red-600 focus:ring-2 focus:ring-red-600/20"
        >
          <option value="">{allowAny ? t('anyOption') : `Select ${t('districtLabel')}`}</option>
          {districts.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor={`${idPrefix}-city`} className="block text-sm font-medium text-neutral-700 mb-1.5">
          {t('cityLabel')} {required && <span className="text-red-600">*</span>}
        </label>
        <select
          id={`${idPrefix}-city`}
          value={cityValue}
          required={required}
          onChange={(e) =>
            onChange({
              state: stateValue,
              district: districtValue,
              city: e.target.value,
              area: '',
            })
          }
          className="w-full min-h-[44px] px-3 py-2 bg-white border border-neutral-300 rounded-lg text-sm text-neutral-900 focus:outline-none focus:border-red-600 focus:ring-2 focus:ring-red-600/20"
        >
          <option value="">{allowAny ? t('anyOption') : `Select ${t('cityLabel')}`}</option>
          {cities.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor={`${idPrefix}-area`} className="block text-sm font-medium text-neutral-700 mb-1.5">
          {t('areaLabel')} {required && <span className="text-red-600">*</span>}
        </label>
        <input
          id={`${idPrefix}-area`}
          list={`${idPrefix}-area-list`}
          value={areaValue}
          required={required}
          placeholder={allowAny ? t('anyOption') : 'e.g. Marathahalli'}
          onChange={(e) =>
            onChange({
              state: stateValue,
              district: districtValue,
              city: cityValue,
              area: e.target.value,
            })
          }
          className="w-full min-h-[44px] px-3 py-2 bg-white border border-neutral-300 rounded-lg text-sm text-neutral-900 focus:outline-none focus:border-red-600 focus:ring-2 focus:ring-red-600/20"
        />
        <datalist id={`${idPrefix}-area-list`}>
          {areas.map((a) => (
            <option key={a} value={a} />
          ))}
        </datalist>
      </div>
    </div>
  );
}

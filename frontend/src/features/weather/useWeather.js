import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { fetchForecast, searchLocations } from '../../api/weather'
import { useDebouncedValue } from '../../hooks/useDebouncedValue'
import { rainLevel } from './rain'

export const MIN_QUERY_LENGTH = 2 // the backend rejects shorter searches
const SEARCH_DELAY_MS = 300
// Same lifetimes as the backend cache: refetching sooner would only return the cached copy.
const SEARCH_FRESH_MS = 24 * 60 * 60 * 1000
const FORECAST_FRESH_MS = 15 * 60 * 1000

/** Autocomplete: searches once typing pauses for 300 ms and the text has 2+ characters. */
export function useLocationSearch(text) {
  const query = useDebouncedValue(text.trim(), SEARCH_DELAY_MS)
  const enabled = query.length >= MIN_QUERY_LENGTH
  const result = useQuery({
    queryKey: ['weather', 'locations', query.toLowerCase()],
    queryFn: () => searchLocations(query),
    enabled,
    staleTime: SEARCH_FRESH_MS,
    placeholderData: keepPreviousData, // keep the old suggestions while the next ones load
  })
  return { ...result, enabled }
}

/** The 7-day forecast of `location`, or an idle query while no location is picked. */
export function useForecast(location) {
  return useQuery({
    queryKey: ['weather', 'forecast', location?.latitude, location?.longitude],
    queryFn: () => fetchForecast(location),
    enabled: Boolean(location),
    staleTime: FORECAST_FRESH_MS,
  })
}

/**
 * The weather of each task's due date, from the whole 7-day forecast (not just the range on
 * screen). Returns `forTask(task)` → `{ rain, weather }`, both undefined unless the task is
 * outdoor and due on a forecast day:
 * - `rain`: `{ probability, level }` for the list's tag, only for open tasks (done ones are done)
 *   on a day with rain possible or likely;
 * - `weather`: `{ place, day }` for the details modal.
 * Same query as the weather card, so it never sends a request of its own.
 */
export function useTaskWeather(location) {
  const { data } = useForecast(location)
  return useMemo(() => {
    const byDate = new Map((data?.daily ?? []).map((day) => [day.date, day]))
    return (task) => {
      const day = task.is_outdoor && task.due_date ? byDate.get(task.due_date) : undefined
      if (!day) return {}
      const level = rainLevel(day.precipitation_probability)
      const rain =
        level && !task.is_completed
          ? { probability: day.precipitation_probability, level }
          : undefined
      return { rain, weather: { place: location.name, day } }
    }
  }, [data, location])
}

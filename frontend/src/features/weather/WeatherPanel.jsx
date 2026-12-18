import { useOpenOutdoorTasksByDate } from '../tasks/useTasks'
import ForecastFilters from './ForecastFilters'
import ForecastList from './ForecastList'
import { placeLabel } from './format'
import LocationSearch from './LocationSearch'
import { useForecast } from './useWeather'
import styles from './Weather.module.css'

/**
 * The weather card: location search, then the forecast of the picked place.
 * `selection` is the dashboard's `useWeatherSelection()` (place, range and open day).
 */
export default function WeatherPanel({ selection }) {
  const { location, selectLocation, days, setDays, selectedDate, setSelectedDate } = selection
  const forecast = useForecast(location)
  const outdoorByDate = useOpenOutdoorTasksByDate({ enabled: Boolean(location) })

  return (
    <section className="card" aria-labelledby="weather-heading">
      <h2 id="weather-heading">Weather</h2>
      <LocationSearch onSelect={selectLocation} />
      {location ? (
        <>
          <div className={styles.toolbar}>
            <p className={styles.place}>{placeLabel(location)}</p>
            <ForecastFilters days={days} onChange={setDays} />
          </div>
          <Forecast
            query={forecast}
            days={days}
            selectedDate={selectedDate}
            onSelectDate={setSelectedDate}
            outdoorByDate={outdoorByDate}
          />
        </>
      ) : (
        <p className={styles.hint}>
          Search a location to see today, the next 3 days or the week ahead.
        </p>
      )}
    </section>
  )
}

function Forecast({ query, days, selectedDate, onSelectDate, outdoorByDate }) {
  if (query.isPending) return <p role="status">Loading forecast…</p>
  if (query.isError) {
    return (
      <div role="alert" className={styles.error}>
        <p>The weather service is unavailable right now.</p>
        <button type="button" onClick={() => query.refetch()}>
          Retry
        </button>
      </div>
    )
  }
  // One 7-day response serves every range: the filters only slice it.
  return (
    <ForecastList
      days={query.data.daily.slice(0, days)}
      units={query.data.units}
      selectedDate={selectedDate}
      onSelectDate={onSelectDate}
      outdoorByDate={outdoorByDate}
    />
  )
}
